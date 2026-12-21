import { Chess } from 'chess.js';

export type GamePhase = 'opening' | 'middlegame' | 'endgame';

export type TablebaseCategory =
  | 'win'
  | 'maybe-win'
  | 'cursed-win'
  | 'draw'
  | 'blessed-loss'
  | 'loss'
  | 'maybe-loss'
  | 'unknown';

export interface TablebaseResult {
  uci: string;
  san: string;
  category: TablebaseCategory;
  /** Result label from the side-to-move perspective */
  labelRu: string;
  dtz: number | null;
  dtm: number | null;
}

export interface BookMoveResult {
  uci: string;
  san: string;
  source: 'lichess-book' | 'eco-book';
  label?: string;
}

export function countPieces(fen: string): number {
  const placement = fen.split(' ')[0] || '';
  let count = 0;
  for (let i = 0; i < placement.length; i++) {
    const ch = placement[i];
    if ((ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z')) {
      count++;
    }
  }
  return count;
}

export function detectGamePhase(fen: string, plyCount: number): GamePhase {
  const pieces = countPieces(fen);
  if (pieces < 14) return 'endgame';
  if (plyCount <= 12 && pieces >= 26) return 'opening';
  return 'middlegame';
}

/**
 * Checks whether either side has a passed pawn (no enemy pawns on same or adjacent files ahead).
 */
export function hasPassedPawn(fen: string): boolean {
  try {
    const game = new Chess(fen);
    const board = game.board();
    const whitePawns: Array<{ r: number; c: number }> = [];
    const blackPawns: Array<{ r: number; c: number }> = [];

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const piece = board[r][c];
        if (!piece || piece.type !== 'p') continue;
        if (piece.color === 'w') whitePawns.push({ r, c });
        else blackPawns.push({ r, c });
      }
    }

    for (const wp of whitePawns) {
      // Only consider advanced passed pawns (5th rank or further) as sharp
      if (wp.r > 3) continue;
      const blocked = blackPawns.some(
        (bp) => bp.r < wp.r && Math.abs(bp.c - wp.c) <= 1
      );
      if (!blocked) return true;
    }

    for (const bp of blackPawns) {
      if (bp.r < 4) continue;
      const blocked = whitePawns.some(
        (wp) => wp.r > bp.r && Math.abs(wp.c - bp.c) <= 1
      );
      if (!blocked) return true;
    }
  } catch {
    // ignore malformed FEN
  }
  return false;
}

export function isSharpPosition(fen: string, lastMoveWasCapture = false): boolean {
  if (lastMoveWasCapture) return true;
  try {
    const game = new Chess(fen);
    if (game.inCheck()) return true;
    if (hasPassedPawn(fen)) return true;
  } catch {
    // ignore
  }
  return false;
}

export interface CloudEvalResult {
  uci: string;
  san: string;
  depth: number;
  cp: number;
  mate: number | null;
  evalText: string;
  pvUci: string[];
}

export function isObviousRecaptureOrCheckReply(
  fen: string,
  lastMoveWasCapture = false
): boolean {
  try {
    const game = new Chess(fen);
    const legal = game.moves({ verbose: true });
    if (legal.length <= 2) return true;
    if (game.inCheck() && legal.length <= 4) return true;
    if (lastMoveWasCapture) {
      const captures = legal.filter((m) => Boolean(m.captured));
      if (captures.length === 1) return true;
    }
  } catch {
    // ignore
  }
  return false;
}

/**
 * Computes dynamic Stockfish time budget per user specification:
 * - With clock: remainingMs / 30 + incrementMs, max 4000 ms (up to 6000 ms in critical/sharp positions).
 * - Without clock: opening up to 300 ms, middlegame 800–1500 ms, endgame 1500–2500 ms.
 * - Mobile: slightly shorter budget, never artificial mistakes.
 */
export function computeDynamicMovetime(opts: {
  fen: string;
  plyCount: number;
  lastMoveWasCapture?: boolean;
  evalDeltaCp?: number;
  remainingMs?: number;
  incrementMs?: number;
  isMobile?: boolean;
}): {
  movetime: number;
  criticalMaxMs: number;
  phase: GamePhase;
  sharpBonus: boolean;
  pieces: number;
} {
  const pieces = countPieces(opts.fen);
  const phase = detectGamePhase(opts.fen, opts.plyCount);
  const mobileScale = opts.isMobile ? 0.72 : 1;

  const sharp =
    isSharpPosition(opts.fen, opts.lastMoveWasCapture) ||
    Math.abs(opts.evalDeltaCp ?? 0) >= 120;

  // Party with clock
  if (typeof opts.remainingMs === 'number' && opts.remainingMs > 0) {
    const inc = Math.max(0, opts.incrementMs ?? 0);
    const raw = Math.floor(opts.remainingMs / 30) + inc;
    const normalMax = Math.round(4000 * mobileScale);
    const critMax = Math.round(6000 * mobileScale);
    // Keep at least 200ms unless critically flagging (< 3s)
    const minBudget = opts.remainingMs < 3000 ? 120 : 200;
    const target = sharp
      ? Math.min(critMax, Math.round(raw * 1.25))
      : Math.min(normalMax, raw);
    return {
      movetime: Math.max(minBudget, target),
      criticalMaxMs: Math.max(minBudget, critMax),
      phase,
      sharpBonus: sharp,
      pieces,
    };
  }

  // No clock
  let base = 1000;
  let criticalMax = 1500;
  if (phase === 'opening') {
    base = 280;
    criticalMax = 300;
  } else if (phase === 'endgame') {
    base = sharp ? 2500 : 1800;
    criticalMax = 2500;
  } else {
    base = sharp ? 1500 : 950;
    criticalMax = 1500;
  }

  const movetime = Math.max(200, Math.round(base * mobileScale));
  const scaledMax = Math.max(movetime, Math.round(criticalMax * mobileScale));

  return {
    movetime,
    criticalMaxMs: scaledMax,
    phase,
    sharpBonus: sharp,
    pieces,
  };
}

function tablebaseLabelRu(category: TablebaseCategory): string {
  switch (category) {
    case 'win':
    case 'maybe-win':
    case 'cursed-win':
      return 'Теоретически выигрыш';
    case 'draw':
    case 'blessed-loss':
      return 'Теоретически ничья';
    case 'loss':
    case 'maybe-loss':
      return 'Теоретически проигрыш';
    default:
      return 'Таблица эндшпилей';
  }
}

/**
 * Queries Lichess Cloud Eval API with strict 400 ms timeout.
 * Returns a move only when depth > 30 and the move is legal.
 */
export async function queryLichessCloudEval(fen: string): Promise<CloudEvalResult | null> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 400);
  try {
    const url = `https://lichess.org/api/cloud-eval?fen=${encodeURIComponent(fen)}&multiPv=1`;
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;

    const data = (await res.json()) as {
      depth?: number;
      pvs?: Array<{
        moves?: string;
        cp?: number;
        mate?: number;
      }>;
    };

    const depth = typeof data.depth === 'number' ? data.depth : 0;
    if (depth <= 30) return null;

    const pv = data.pvs?.[0];
    if (!pv?.moves) return null;

    const pvUci = pv.moves.trim().split(/\s+/).filter(Boolean);
    const firstUci = pvUci[0];
    if (!firstUci || firstUci.length < 4) return null;

    const g = new Chess(fen);
    const moved = g.move({
      from: firstUci.slice(0, 2),
      to: firstUci.slice(2, 4),
      promotion: firstUci.length > 4 ? firstUci[4] : undefined,
    });
    if (!moved) return null;

    const mate = typeof pv.mate === 'number' ? pv.mate : null;
    const cp = typeof pv.cp === 'number' ? pv.cp : 0;
    const evalText =
      mate !== null
        ? `#${Math.abs(mate)}`
        : `${cp >= 0 ? '+' : ''}${(cp / 100).toFixed(1)}`;

    return {
      uci: firstUci,
      san: moved.san,
      depth,
      cp,
      mate,
      evalText,
      pvUci,
    };
  } catch {
    return null;
  } finally {
    window.clearTimeout(timeout);
  }
}

/**
 * Queries Lichess Syzygy 7-man tablebase API when <= 7 pieces remain on board.
 * Silently returns null on network error or timeout.
 */
export async function queryLichessTablebase(
  fen: string,
  opts?: { timeoutMs?: number }
): Promise<TablebaseResult | null> {
  if (countPieces(fen) > 7) return null;

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), opts?.timeoutMs ?? 2500);
  try {
    const url = `https://tablebase.lichess.ovh/standard?fen=${encodeURIComponent(fen)}`;
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;

    const data = (await res.json()) as {
      category?: string;
      dtz?: number | null;
      dtm?: number | null;
      moves?: Array<{
        uci?: string;
        san?: string;
        category?: string;
        dtz?: number | null;
        dtm?: number | null;
      }>;
    };

    const topMove = data.moves?.[0];
    if (!topMove?.uci || !topMove?.san) return null;

    const rawCat = (data.category ?? 'unknown') as TablebaseCategory;

    return {
      uci: topMove.uci,
      san: topMove.san,
      category: rawCat,
      labelRu: tablebaseLabelRu(rawCat),
      dtz: typeof data.dtz === 'number' ? data.dtz : null,
      dtm: typeof data.dtm === 'number' ? data.dtm : null,
    };
  } catch {
    return null;
  } finally {
    window.clearTimeout(timeout);
  }
}

/**
 * Queries Lichess Masters Opening Explorer for theoretical opening moves.
 * When pickBest === true (level 20), selects the strongest move by win/draw statistics
 * among reliable master moves (never random).
 */
export async function queryLichessOpeningBook(
  fen: string,
  opts?: { pickBest?: boolean; timeoutMs?: number }
): Promise<BookMoveResult | null> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), opts?.timeoutMs ?? 1200);
  try {
    const url = `https://explorer.lichess.ovh/masters?fen=${encodeURIComponent(fen)}`;
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;

    const data = (await res.json()) as {
      opening?: { eco?: string; name?: string } | null;
      moves?: Array<{
        uci?: string;
        san?: string;
        white?: number;
        draws?: number;
        black?: number;
      }>;
    };

    const moves = (data.moves ?? []).filter(
      (m) => m.uci && m.san && (m.white ?? 0) + (m.draws ?? 0) + (m.black ?? 0) > 0
    );
    if (moves.length === 0) return null;

    let pick = moves[0];

    if (opts?.pickBest) {
      // Pick strongest move by statistics for side to move (Laplace-smoothed score rate)
      const isWhite = fen.split(' ')[1] !== 'b';
      const maxGames = Math.max(
        ...moves.map((m) => (m.white ?? 0) + (m.draws ?? 0) + (m.black ?? 0))
      );
      const minGamesThreshold = Math.min(25, Math.max(1, Math.floor(maxGames * 0.12)));
      const reliable = moves.filter(
        (m) => (m.white ?? 0) + (m.draws ?? 0) + (m.black ?? 0) >= minGamesThreshold
      );
      const pool = reliable.length > 0 ? reliable : moves.slice(0, 3);

      let bestScore = -1;
      for (const m of pool) {
        const w = m.white ?? 0;
        const d = m.draws ?? 0;
        const b = m.black ?? 0;
        const total = w + d + b;
        const sidePoints = (isWhite ? w : b) + 0.5 * d;
        // Bayesian prior pulls tiny samples slightly toward 0.5
        const score = (sidePoints + 5) / (total + 10);
        if (score > bestScore) {
          bestScore = score;
          pick = m;
        }
      }
    } else {
      // Weighted random among top 3 master moves for natural variety at lower levels
      const top = moves.slice(0, 3);
      const weights = top.map((m) => (m.white ?? 0) + (m.draws ?? 0) + (m.black ?? 0));
      const total = weights.reduce((a, b) => a + b, 0);
      let r = Math.random() * total;
      pick = top[0];
      for (let i = 0; i < top.length; i++) {
        r -= weights[i];
        if (r <= 0) {
          pick = top[i];
          break;
        }
      }
    }

    const label = data.opening?.name
      ? `${data.opening.eco ? data.opening.eco + ': ' : ''}${data.opening.name}`
      : undefined;

    return {
      uci: pick.uci!,
      san: pick.san!,
      source: 'lichess-book',
      label,
    };
  } catch {
    return null;
  } finally {
    window.clearTimeout(timeout);
  }
}
