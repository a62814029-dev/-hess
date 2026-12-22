import { Chess, type Square } from 'chess.js';
import type { EvalScore, MoveClassificationId, PieceColor } from '../types/chess';
import { evalToMoverWinProb, formatEval } from './classification';
import { analysisEngine, normalizeFenKey } from './analysisEngine';
import { countPieces } from './externalChessData';

export type EndgameOutcome = 'win' | 'draw' | 'loss';

export interface EndgameTbMove {
  uci: string;
  san: string;
  category: 'win' | 'maybe-win' | 'cursed-win' | 'draw' | 'blessed-loss' | 'maybe-loss' | 'loss';
  dtz: number | null;
  dtm: number | null;
  zeroing: boolean;
  checkmate: boolean;
  stalemate: boolean;
}

export interface EndgameTablebaseFull {
  fenKey: string;
  category: 'win' | 'maybe-win' | 'cursed-win' | 'draw' | 'blessed-loss' | 'maybe-loss' | 'loss';
  dtz: number | null;
  dtm: number | null;
  checkmate: boolean;
  stalemate: boolean;
  insufficient_material: boolean;
  moves: EndgameTbMove[];
}

export interface EndgameEvalSnapshot {
  outcome: EndgameOutcome;
  source: 'tablebase' | 'stockfish';
  bestMoveUci: string | null;
  bestMoveSan: string | null;
  dtzPlies: number | null;
  dtmPlies: number | null;
  dtzMoves: number | null;
  dtmMoves: number | null;
  cpFromWhite: number | null;
  mateFromWhite: number | null;
  evalText: string;
  tablebaseLabel: string | null;
}

export interface EndgameMoveCheckResult {
  lostOutcome: boolean;
  classification: MoveClassificationId;
  message: string;
  beforeSnap: EndgameEvalSnapshot;
  afterSnap: EndgameEvalSnapshot;
  bestMoveUci: string | null;
  bestMoveSan: string | null;
}

const tbFullCache = new Map<string, EndgameTablebaseFull>();

function pliesToFullMoves(plies: number | null | undefined): number | null {
  if (plies === null || plies === undefined || !Number.isFinite(plies)) return null;
  return Math.ceil(Math.abs(plies) / 2);
}

function mapCategoryLabelRu(category: string): string {
  switch (category) {
    case 'win':
    case 'maybe-win':
      return 'Выигрыш по базе эндшпилей';
    case 'cursed-win':
      return 'Выигрыш, но мешает правило 50 ходов';
    case 'draw':
      return 'Теоретическая ничья по базе';
    case 'blessed-loss':
      return 'Ничья по правилу 50 ходов';
    case 'loss':
    case 'maybe-loss':
      return 'Проигрыш по базе эндшпилей';
    default:
      return 'Оценка по базе эндшпилей';
  }
}

/**
 * Maps Lichess Tablebase category (always reported from the side-to-move's perspective)
 * to the student's perspective (`playerColor`).
 */
export function mapTbCategoryForPlayer(
  category: EndgameTablebaseFull['category'],
  sideToMove: PieceColor,
  playerColor: PieceColor
): EndgameOutcome {
  if (category === 'draw' || category === 'cursed-win' || category === 'blessed-loss') {
    return 'draw';
  }
  const sideToMoveWinning = category === 'win' || category === 'maybe-win';
  if (sideToMove === playerColor) {
    return sideToMoveWinning ? 'win' : 'loss';
  }
  return sideToMoveWinning ? 'loss' : 'win';
}

export async function fetchEndgameTablebaseFull(
  fen: string,
  timeoutMs = 4500
): Promise<EndgameTablebaseFull | null> {
  if (countPieces(fen) > 7) return null;

  const fenKey = normalizeFenKey(fen);
  const cached = tbFullCache.get(fenKey);
  if (cached) return cached;

  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);
    const url = `https://tablebase.lichess.ovh/standard?fen=${encodeURIComponent(fen)}`;
    const res = await fetch(url, { signal: controller.signal });
    window.clearTimeout(timer);
    if (!res.ok) return null;

    const data = (await res.json()) as {
      category?: EndgameTablebaseFull['category'];
      dtz?: number | null;
      dtm?: number | null;
      checkmate?: boolean;
      stalemate?: boolean;
      insufficient_material?: boolean;
      moves?: Array<{
        uci: string;
        san: string;
        category: EndgameTbMove['category'];
        dtz?: number | null;
        dtm?: number | null;
        zeroing?: boolean;
        checkmate?: boolean;
        stalemate?: boolean;
      }>;
    };

    if (!data.category) return null;

    const parsed: EndgameTablebaseFull = {
      fenKey,
      category: data.category,
      dtz: data.dtz ?? null,
      dtm: data.dtm ?? null,
      checkmate: Boolean(data.checkmate),
      stalemate: Boolean(data.stalemate),
      insufficient_material: Boolean(data.insufficient_material),
      moves: Array.isArray(data.moves)
        ? data.moves.map((m) => ({
            uci: m.uci,
            san: m.san,
            category: m.category,
            dtz: m.dtz ?? null,
            dtm: m.dtm ?? null,
            zeroing: Boolean(m.zeroing),
            checkmate: Boolean(m.checkmate),
            stalemate: Boolean(m.stalemate),
          }))
        : [],
    };

    if (tbFullCache.size > 400) {
      const oldest = tbFullCache.keys().next().value;
      if (oldest) tbFullCache.delete(oldest);
    }
    tbFullCache.set(fenKey, parsed);
    return parsed;
  } catch {
    return null;
  }
}

function evalScoreToOutcome(score: EvalScore, playerColor: PieceColor): {
  outcome: EndgameOutcome;
  playerCp: number;
} {
  const sign = playerColor === 'w' ? 1 : -1;
  if (score.mate !== null) {
    const playerMate = score.mate * sign;
    if (playerMate > 0) return { outcome: 'win', playerCp: 10000 };
    if (playerMate < 0) return { outcome: 'loss', playerCp: -10000 };
    return { outcome: 'draw', playerCp: 0 };
  }
  const playerCp = score.cp * sign;
  if (playerCp >= 165) return { outcome: 'win', playerCp };
  if (playerCp <= -165) return { outcome: 'loss', playerCp };
  return { outcome: 'draw', playerCp };
}

function tbOutcomeToSyntheticEval(
  outcome: EndgameOutcome,
  playerColor: PieceColor,
  dtmMoves: number | null
): { cpFromWhite: number | null; mateFromWhite: number | null; evalText: string } {
  const sign = playerColor === 'w' ? 1 : -1;
  if (outcome === 'win') {
    if (dtmMoves !== null && dtmMoves > 0) {
      const m = sign * dtmMoves;
      return {
        cpFromWhite: null,
        mateFromWhite: m,
        evalText: m > 0 ? `#${Math.abs(m)}` : `-#${Math.abs(m)}`,
      };
    }
    return {
      cpFromWhite: sign * 900,
      mateFromWhite: null,
      evalText: playerColor === 'w' ? '+9.0' : '-9.0',
    };
  }
  if (outcome === 'loss') {
    if (dtmMoves !== null && dtmMoves > 0) {
      const m = -sign * dtmMoves;
      return {
        cpFromWhite: null,
        mateFromWhite: m,
        evalText: m > 0 ? `#${Math.abs(m)}` : `-#${Math.abs(m)}`,
      };
    }
    return {
      cpFromWhite: -sign * 900,
      mateFromWhite: null,
      evalText: playerColor === 'w' ? '-9.0' : '+9.0',
    };
  }
  return {
    cpFromWhite: 0,
    mateFromWhite: null,
    evalText: '0.0',
  };
}

/**
 * Evaluates an endgame position from the student's (`playerColor`) perspective.
 * Uses Lichess 7-piece Tablebase whenever <= 7 pieces; falls back to full-strength Stockfish.
 */
export async function evaluateEndgamePosition(
  fen: string,
  playerColor: PieceColor,
  stockfishFallbackDepth = 18
): Promise<EndgameEvalSnapshot> {
  const game = new Chess(fen);
  const sideToMove = game.turn();

  // Terminal check before querying
  if (game.isCheckmate()) {
    const winner: PieceColor = sideToMove === 'w' ? 'b' : 'w';
    const outcome: EndgameOutcome = winner === playerColor ? 'win' : 'loss';
    return {
      outcome,
      source: 'tablebase',
      bestMoveUci: null,
      bestMoveSan: null,
      dtzPlies: 0,
      dtmPlies: 0,
      dtzMoves: 0,
      dtmMoves: 0,
      cpFromWhite: null,
      mateFromWhite: winner === 'w' ? 1 : -1,
      evalText: outcome === 'win' ? 'Мат!' : 'Получен мат',
      tablebaseLabel: outcome === 'win' ? 'Мат' : 'Проигрыш',
    };
  }
  if (game.isDraw()) {
    return {
      outcome: 'draw',
      source: 'tablebase',
      bestMoveUci: null,
      bestMoveSan: null,
      dtzPlies: 0,
      dtmPlies: 0,
      dtzMoves: 0,
      dtmMoves: 0,
      cpFromWhite: 0,
      mateFromWhite: null,
      evalText: '0.0 (Ничья)',
      tablebaseLabel: 'Ничья',
    };
  }

  if (countPieces(fen) <= 7) {
    const tb = await fetchEndgameTablebaseFull(fen);
    if (tb) {
      const outcome = mapTbCategoryForPlayer(tb.category, sideToMove, playerColor);
      const best = tb.moves[0] ?? null;
      const dtzMoves = pliesToFullMoves(tb.dtz);
      const dtmMoves = pliesToFullMoves(tb.dtm);
      const syn = tbOutcomeToSyntheticEval(outcome, playerColor, dtmMoves);
      return {
        outcome,
        source: 'tablebase',
        bestMoveUci: best?.uci ?? null,
        bestMoveSan: best?.san ?? null,
        dtzPlies: tb.dtz,
        dtmPlies: tb.dtm,
        dtzMoves,
        dtmMoves,
        cpFromWhite: syn.cpFromWhite,
        mateFromWhite: syn.mateFromWhite,
        evalText: syn.evalText,
        tablebaseLabel: mapCategoryLabelRu(tb.category),
      };
    }
  }

  // Stockfish fallback (> 7 pieces or Tablebase offline)
  const sf = await analysisEngine.analyzePosition(fen, {
    depth: stockfishFallbackDepth,
    maxTimeMs: 1800,
    multiPV: 1,
  });

  if (sf) {
    const mapped = evalScoreToOutcome(sf.score, playerColor);
    return {
      outcome: mapped.outcome,
      source: 'stockfish',
      bestMoveUci: sf.bestMoveUci || null,
      bestMoveSan: sf.bestMoveSan || null,
      dtzPlies: null,
      dtmPlies: null,
      dtzMoves: null,
      dtmMoves: sf.score.mate !== null ? Math.abs(sf.score.mate) : null,
      cpFromWhite: sf.score.mate === null ? sf.score.cp : null,
      mateFromWhite: sf.score.mate,
      evalText: formatEval(sf.score),
      tablebaseLabel: sf.tablebaseLabel ?? null,
    };
  }

  return {
    outcome: 'draw',
    source: 'stockfish',
    bestMoveUci: null,
    bestMoveSan: null,
    dtzPlies: null,
    dtmPlies: null,
    dtzMoves: null,
    dtmMoves: null,
    cpFromWhite: 0,
    mateFromWhite: null,
    evalText: '0.0',
    tablebaseLabel: null,
  };
}

function snapshotToEvalScore(snap: EndgameEvalSnapshot): EvalScore {
  return {
    cp: snap.cpFromWhite ?? 0,
    mate: snap.mateFromWhite,
  };
}

/**
 * Checks after EVERY student move whether the theoretical result was preserved or lost.
 * Uses Tablebase for <= 7 pieces and Stockfish for > 7 pieces.
 */
export async function checkPlayerEndgameMove(params: {
  fenBefore: string;
  fenAfter: string;
  moveSan: string;
  playerColor: PieceColor;
  targetOutcome: 'win' | 'draw';
  beforeSnapCached?: EndgameEvalSnapshot | null;
}): Promise<EndgameMoveCheckResult> {
  const { fenBefore, fenAfter, moveSan, playerColor, targetOutcome, beforeSnapCached } = params;

  const beforeSnap =
    beforeSnapCached ?? (await evaluateEndgamePosition(fenBefore, playerColor, 18));
  const afterSnap = await evaluateEndgamePosition(fenAfter, playerColor, 18);

  const bestMoveUci = beforeSnap.bestMoveUci;
  const bestMoveSan = beforeSnap.bestMoveSan;

  // Immediate check if the player's move itself matched best move
  if (bestMoveSan && moveSan === bestMoveSan) {
    return {
      lostOutcome: false,
      classification: 'best',
      message: targetOutcome === 'win' ? 'Точный ход, выигрыш сохранён.' : 'Точный защитный ход.',
      beforeSnap,
      afterSnap,
      bestMoveUci,
      bestMoveSan,
    };
  }

  // Verify via Tablebase / Stockfish outcome transition
  if (targetOutcome === 'win') {
    if (beforeSnap.outcome === 'win' && afterSnap.outcome === 'loss') {
      return {
        lostOutcome: true,
        classification: 'blunder',
        message: 'Этот ход теряет выигрыш и отдаёт партию.',
        beforeSnap,
        afterSnap,
        bestMoveUci,
        bestMoveSan,
      };
    }
    if (beforeSnap.outcome === 'win' && afterSnap.outcome === 'draw') {
      return {
        lostOutcome: true,
        classification: 'mistake',
        message: 'Этот ход теряет выигрыш — позиция становится ничейной.',
        beforeSnap,
        afterSnap,
        bestMoveUci,
        bestMoveSan,
      };
    }
    // Additional Stockfish win-probability guard for > 7 pieces positions
    if (afterSnap.source === 'stockfish' && beforeSnap.source === 'stockfish') {
      const wpBefore = evalToMoverWinProb(snapshotToEvalScore(beforeSnap), playerColor);
      const wpAfter = evalToMoverWinProb(snapshotToEvalScore(afterSnap), playerColor);
      if (wpBefore - wpAfter >= 18 && afterSnap.outcome !== 'win') {
        return {
          lostOutcome: true,
          classification: wpAfter < 35 ? 'blunder' : 'mistake',
          message: 'Этот ход теряет решающий перевес.',
          beforeSnap,
          afterSnap,
          bestMoveUci,
          bestMoveSan,
        };
      }
    }
  } else {
    // targetOutcome === 'draw'
    if (beforeSnap.outcome !== 'loss' && afterSnap.outcome === 'loss') {
      return {
        lostOutcome: true,
        classification: 'blunder',
        message: 'Этот ход теряет ничью — соперник теперь выигрывает.',
        beforeSnap,
        afterSnap,
        bestMoveUci,
        bestMoveSan,
      };
    }
    if (afterSnap.source === 'stockfish' && beforeSnap.source === 'stockfish') {
      const wpBefore = evalToMoverWinProb(snapshotToEvalScore(beforeSnap), playerColor);
      const wpAfter = evalToMoverWinProb(snapshotToEvalScore(afterSnap), playerColor);
      if (wpBefore - wpAfter >= 16 && afterSnap.outcome === 'loss') {
        return {
          lostOutcome: true,
          classification: 'blunder',
          message: 'Этот ход теряет ничью.',
          beforeSnap,
          afterSnap,
          bestMoveUci,
          bestMoveSan,
        };
      }
    }
  }

  return {
    lostOutcome: false,
    classification: 'good',
    message:
      targetOutcome === 'win'
        ? 'Выигрыш сохранён, продолжайте реализацию.'
        : 'Ничья сохранена, продолжайте точную защиту.',
    beforeSnap,
    afterSnap,
    bestMoveUci,
    bestMoveSan,
  };
}

/**
 * Picks the strongest possible bot reply in Endgame practice:
 * - <= 7 pieces: exact Lichess Tablebase ideal play (fastest win or longest resistance)
 * - Fallback / > 7 pieces: full-strength Stockfish NNUE search
 */
export async function pickIdealBotEndgameMove(fen: string): Promise<{
  uci: string;
  san: string;
  source: 'tablebase' | 'stockfish';
} | null> {
  const game = new Chess(fen);
  const legal = game.moves({ verbose: true });
  if (legal.length === 0) return null;

  if (countPieces(fen) <= 7) {
    const tb = await fetchEndgameTablebaseFull(fen);
    if (tb && tb.moves.length > 0) {
      const top = tb.moves[0];
      return { uci: top.uci, san: top.san, source: 'tablebase' };
    }
  }

  const sf = await analysisEngine.analyzePosition(fen, {
    depth: 18,
    maxTimeMs: 2000,
    multiPV: 1,
  });

  if (sf && sf.bestMoveUci) {
    return {
      uci: sf.bestMoveUci,
      san: sf.bestMoveSan || sf.bestMoveUci,
      source: 'stockfish',
    };
  }

  // Last-resort deterministic legal fallback (should rarely trigger)
  const fallback = legal[0];
  return {
    uci: `${fallback.from}${fallback.to}${fallback.promotion || ''}`,
    san: fallback.san,
    source: 'stockfish',
  };
}

function sqCoords(sq: Square): [number, number] {
  return [sq.charCodeAt(0) - 97, Number(sq[1]) - 1];
}

function chebyshevDist(a: Square, b: Square): number {
  const [fx, fy] = sqCoords(a);
  const [tx, ty] = sqCoords(b);
  return Math.max(Math.abs(fx - tx), Math.abs(fy - ty));
}

const ALL_SQUARES: Square[] = [];
for (let r = 1; r <= 8; r++) {
  for (let f = 0; f < 8; f++) {
    ALL_SQUARES.push(`${String.fromCharCode(97 + f)}${r}` as Square);
  }
}

function randomPick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

/**
 * Generates a fresh legal K+Q vs K or K+R vs K winning starting position
 * calibrated by difficulty (`easy` = edge king, `medium` = 2nd ring, `hard` = center).
 * Guaranteed legal, non-stalemate, non-check, and Q/R cannot be captured on move 1.
 */
export function generateRandomMatePosition(
  piece: 'q' | 'r',
  difficulty: 'easy' | 'medium' | 'hard'
): string {
  const edgeSquares = ALL_SQUARES.filter((s) => {
    const [f, r] = sqCoords(s);
    return f === 0 || f === 7 || r === 0 || r === 7;
  });
  const ringSquares = ALL_SQUARES.filter((s) => {
    const [f, r] = sqCoords(s);
    const onEdge = f === 0 || f === 7 || r === 0 || r === 7;
    const inCenter = f >= 2 && f <= 5 && r >= 2 && r <= 5;
    return !onEdge && !inCenter;
  });
  const centerSquares = ALL_SQUARES.filter((s) => {
    const [f, r] = sqCoords(s);
    return f >= 2 && f <= 5 && r >= 2 && r <= 5;
  });

  const bkPool =
    difficulty === 'easy'
      ? edgeSquares
      : difficulty === 'medium'
        ? ringSquares
        : centerSquares;

  for (let attempt = 0; attempt < 250; attempt++) {
    const bk = randomPick(bkPool);
    const wkCandidates = ALL_SQUARES.filter((s) => {
      if (s === bk) return false;
      const d = chebyshevDist(s, bk);
      if (difficulty === 'easy') return d >= 2 && d <= 3;
      if (difficulty === 'medium') return d >= 2 && d <= 4;
      return d >= 3 && d <= 5;
    });
    if (wkCandidates.length === 0) continue;
    const wk = randomPick(wkCandidates);

    const pCandidates = ALL_SQUARES.filter((s) => {
      if (s === bk || s === wk) return false;
      // Safe from immediate enemy King capture
      if (chebyshevDist(s, bk) < 2) return false;
      return true;
    });
    if (pCandidates.length === 0) continue;
    const psq = randomPick(pCandidates);

    const chess = new Chess();
    chess.clear();
    chess.put({ type: 'k', color: 'w' }, wk);
    chess.put({ type: piece, color: 'w' }, psq);
    chess.put({ type: 'k', color: 'b' }, bk);

    const fen = chess.fen();
    try {
      const check = new Chess(fen);
      if (check.inCheck()) continue;

      // Ensure Black (if flipped to move) isn't already in check or stalemated
      const parts = fen.split(' ');
      parts[1] = 'b';
      const blackCheck = new Chess(parts.join(' '));
      if (blackCheck.inCheck()) continue;
      if (blackCheck.isStalemate()) continue;

      return fen;
    } catch {
      continue;
    }
  }

  // Fallback verified FENs
  if (piece === 'q') {
    return difficulty === 'easy'
      ? '4k3/8/8/4K3/8/8/3Q4/8 w - - 0 1'
      : difficulty === 'medium'
        ? '8/2k5/8/8/5K2/8/1Q6/8 w - - 0 1'
        : '8/8/8/4k3/8/8/2Q5/6K1 w - - 0 1';
  }
  return difficulty === 'easy'
    ? '4k3/8/8/4K3/8/8/2R5/8 w - - 0 1'
    : difficulty === 'medium'
      ? '8/2k5/8/8/5K2/8/1R6/8 w - - 0 1'
      : '8/8/8/4k3/8/8/1R6/6K1 w - - 0 1';
}

export function extractFiftyMoveRemaining(fen: string): {
  halfmoveClock: number;
  movesUsed: number;
  movesLeft: number;
} {
  const parts = fen.trim().split(/\s+/);
  const raw = Number(parts[4] ?? 0);
  const halfmoveClock = Number.isFinite(raw) && raw >= 0 ? raw : 0;
  const movesUsed = Math.floor(halfmoveClock / 2);
  const movesLeft = Math.max(0, 50 - movesUsed);
  return { halfmoveClock, movesUsed, movesLeft };
}
