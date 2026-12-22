import { Chess } from 'chess.js';
import { analysisEngine } from './analysisEngine';
import {
  classifyMove,
  evalToMoverWinProb,
  formatEval,
} from './classification';
import {
  parseValidatedGamePlies,
  type MasterGameRecord,
  type ValidatedGamePly,
} from '../data/masterGames';
import type { EngineLine, EvalScore, MoveClassificationId, PieceColor } from '../types/chess';

export interface StockfishKeyPosition {
  id: string;
  gameId: string;
  ply: number;
  moveNumber: number;
  turn: PieceColor;
  fen: string;
  gameMoveSan: string;
  gameMoveUci: string;
  bestMoveSan: string;
  bestMoveUci: string;
  secondMoveSan: string | null;
  secondMoveUci: string | null;
  evalBefore: EvalScore;
  evalSecond: EvalScore | null;
  gapCp: number;
  evalSwingCp: number;
  reason: 'unique_best' | 'sharp_swing';
  bestLineSan: string[];
  bestLineUci: string[];
  bestLines: EngineLine[];
}

export interface GuessMoveVerdict {
  verdict: 'exact' | 'close' | 'wrong';
  label: string;
  playedSan: string;
  playedUci: string;
  classification: MoveClassificationId;
  winProbBefore: number;
  winProbAfter: number;
  winProbLoss: number;
  evalAfter: EvalScore;
  evalAfterText: string;
  bestMoveSan: string;
  bestMoveUci: string;
  bestLineSan: string[];
}

const KEY_POS_CACHE_KEY = 'chess_trainer_sf_key_positions_v2';
const memoryCache = new Map<string, StockfishKeyPosition[]>();

function scoreToMoverCp(score: EvalScore, turn: PieceColor): number {
  const rawWhiteCp =
    score.mate !== null
      ? score.mate > 0
        ? 10000 - Math.abs(score.mate) * 20
        : -10000 + Math.abs(score.mate) * 20
      : score.cp;
  return turn === 'w' ? rawWhiteCp : -rawWhiteCp;
}

function loadCachedPositions(gameId: string): StockfishKeyPosition[] | null {
  if (memoryCache.has(gameId)) return memoryCache.get(gameId)!;
  try {
    const raw = localStorage.getItem(KEY_POS_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, StockfishKeyPosition[]>;
    if (Array.isArray(parsed[gameId]) && parsed[gameId].length > 0) {
      memoryCache.set(gameId, parsed[gameId]);
      return parsed[gameId];
    }
  } catch {
    // ignore cache errors
  }
  return null;
}

function saveCachedPositions(gameId: string, items: StockfishKeyPosition[]): void {
  memoryCache.set(gameId, items);
  try {
    const raw = localStorage.getItem(KEY_POS_CACHE_KEY);
    const parsed: Record<string, StockfishKeyPosition[]> = raw ? JSON.parse(raw) : {};
    parsed[gameId] = items;
    localStorage.setItem(KEY_POS_CACHE_KEY, JSON.stringify(parsed));
  } catch {
    // ignore storage limits
  }
}

export function getCandidateMiddlegamePlies(
  game: MasterGameRecord,
  plies: ValidatedGamePly[]
): ValidatedGamePly[] {
  const preferredSide: PieceColor =
    game.winner === 'white' ? 'w' : game.winner === 'black' ? 'b' : 'w';

  return plies.filter((p) => {
    if (p.ply < 12 || p.ply > Math.min(plies.length - 2, 68)) return false;
    if (p.pieceCount < 10) return false;
    if (p.turn !== preferredSide) return false;
    const c = new Chess(p.fenBefore);
    // Skip forced 1-move positions
    return c.moves().length >= 4;
  });
}

/**
 * Uses Stockfish MultiPV=3 to select 4–6 critical middlegame positions where:
 *  - Best move beats 2nd best cleanly (>= 85 cp), OR
 *  - Evaluation swings sharply (>= 110 cp) across consecutive candidate plies.
 */
export async function findStockfishKeyPositionsForGame(
  game: MasterGameRecord,
  options?: {
    targetCount?: number;
    maxCandidatesToScan?: number;
    multiPV?: number;
    onProgress?: (scanned: number, total: number) => void;
    signal?: AbortSignal;
  }
): Promise<StockfishKeyPosition[]> {
  const targetCount = options?.targetCount ?? 3;
  const cached = loadCachedPositions(game.id);
  if (cached && cached.length >= targetCount) {
    return cached.slice(0, targetCount);
  }

  const plies = parseValidatedGamePlies(game);
  const candidates = getCandidateMiddlegamePlies(game, plies);

  // Sample evenly across the middlegame if there are many plies so scanning stays snappy
  const maxScan = options?.maxCandidatesToScan ?? 22;
  const multiPV = options?.multiPV ?? 3;
  const sampled: ValidatedGamePly[] = [];
  if (candidates.length <= maxScan) {
    sampled.push(...candidates);
  } else {
    const step = candidates.length / maxScan;
    for (let i = 0; i < maxScan; i++) {
      sampled.push(candidates[Math.floor(i * step)]);
    }
  }

  const detected: StockfishKeyPosition[] = [];
  const fallbackScored: Array<StockfishKeyPosition & { rankScore: number }> = [];
  let prevMoverCp: number | null = null;

  for (let i = 0; i < sampled.length; i++) {
    if (options?.signal?.aborted) break;
    const ply = sampled[i];
    options?.onProgress?.(i + 1, sampled.length);

    try {
      const result = await analysisEngine.analyzePosition(ply.fenBefore, {
        depth: 10,
        maxTimeMs: 420,
        multiPV,
      });
      if (!result) continue;

      const line1 = result.lines[0];
      const line2 = result.lines[1] ?? null;
      if (!line1) continue;

      const cp1 = scoreToMoverCp(line1.score, ply.turn);
      const cp2 = line2 ? scoreToMoverCp(line2.score, ply.turn) : cp1 - 150;
      const gapCp = Math.max(0, cp1 - cp2);
      const evalSwingCp = prevMoverCp !== null ? Math.abs(cp1 - prevMoverCp) : 0;
      prevMoverCp = cp1;

      const isStrongMasterMoment =
        line1.bestMoveUci === ply.uci ||
        gapCp >= 85 ||
        evalSwingCp >= 110;

      if (!isStrongMasterMoment) continue;

      const item: StockfishKeyPosition = {
        id: `${game.id}-ply-${ply.ply}`,
        gameId: game.id,
        ply: ply.ply,
        moveNumber: ply.moveNumber,
        turn: ply.turn,
        fen: ply.fenBefore,
        gameMoveSan: ply.san,
        gameMoveUci: ply.uci,
        bestMoveSan: line1.bestMoveSan || ply.san,
        bestMoveUci: line1.bestMoveUci || ply.uci,
        secondMoveSan: line2?.bestMoveSan || null,
        secondMoveUci: line2?.bestMoveUci || null,
        evalBefore: line1.score,
        evalSecond: line2?.score ?? null,
        gapCp,
        evalSwingCp,
        reason: gapCp >= 85 ? 'unique_best' : 'sharp_swing',
        bestLineSan: line1.pvSan.slice(0, 5),
        bestLineUci: line1.pvUci.slice(0, 5),
        bestLines: result.lines,
      };

      fallbackScored.push({
        ...item,
        rankScore: gapCp + Math.round(evalSwingCp * 0.6),
      });

      if (gapCp >= 85 || evalSwingCp >= 110) {
        const tooClose = detected.some((d) => Math.abs(d.ply - item.ply) < 2);
        if (!tooClose) {
          detected.push(item);
        }
      }
    } catch {
      // Skip canceled or transient position errors
    }
  }

  let finalItems = detected;
  if (finalItems.length < targetCount) {
    const extras = fallbackScored
      .filter((f) => !finalItems.some((d) => Math.abs(d.ply - f.ply) < 2))
      .sort((a, b) => b.rankScore - a.rankScore);
    for (const ex of extras) {
      if (finalItems.length >= targetCount) break;
      if (!finalItems.some((d) => Math.abs(d.ply - ex.ply) < 2)) {
        finalItems.push(ex);
      }
    }
  }

  finalItems = finalItems
    .sort((a, b) => a.ply - b.ply)
    .slice(0, targetCount);

  if (finalItems.length > 0 && !options?.signal?.aborted) {
    saveCachedPositions(game.id, finalItems);
  }

  return finalItems;
}

/**
 * Analyzes a single curated reinforcement FEN with Stockfish MultiPV=2.
 */
export async function analyzeSingleKeyPosition(params: {
  id: string;
  gameId: string;
  ply: number;
  fen: string;
  gameMoveSan: string;
  gameMoveUci: string;
}): Promise<StockfishKeyPosition | null> {
  try {
    const chess = new Chess(params.fen);
    const turn = chess.turn();
    const moveNumber = Number(params.fen.split(' ')[5] || '15');
    const result = await analysisEngine.analyzePosition(params.fen, {
      depth: 12,
      maxTimeMs: 650,
      multiPV: 3,
    });
    if (!result) return null;
    const line1 = result.lines[0];
    const line2 = result.lines[1] ?? null;
    if (!line1) return null;

    const cp1 = scoreToMoverCp(line1.score, turn);
    const cp2 = line2 ? scoreToMoverCp(line2.score, turn) : cp1 - 120;

    return {
      id: params.id,
      gameId: params.gameId,
      ply: params.ply,
      moveNumber,
      turn,
      fen: params.fen,
      gameMoveSan: params.gameMoveSan,
      gameMoveUci: params.gameMoveUci,
      bestMoveSan: line1.bestMoveSan || params.gameMoveSan,
      bestMoveUci: line1.bestMoveUci || params.gameMoveUci,
      secondMoveSan: line2?.bestMoveSan || null,
      secondMoveUci: line2?.bestMoveUci || null,
      evalBefore: line1.score,
      evalSecond: line2?.score ?? null,
      gapCp: Math.max(0, cp1 - cp2),
      evalSwingCp: 0,
      reason: 'unique_best',
      bestLineSan: line1.pvSan.slice(0, 5),
      bestLineUci: line1.pvUci.slice(0, 5),
      bestLines: result.lines,
    };
  } catch {
    return null;
  }
}

/**
 * Evaluates a user's guessed move against both the master move and Stockfish's evaluation:
 * - Верно: matches master move OR Stockfish best move (loss ~0%)
 * - Почти верно (потеря до 5%): win probability loss <= 5%
 * - Неверно: win probability loss > 5%
 */
export async function evaluateGuessMove(
  keyPos: StockfishKeyPosition,
  from: string,
  to: string,
  promotion?: string
): Promise<GuessMoveVerdict | null> {
  const chess = new Chess(keyPos.fen);
  let move;
  try {
    move = chess.move({ from, to, promotion: promotion || 'q' });
  } catch {
    return null;
  }
  if (!move) return null;

  const playedUci = `${move.from}${move.to}${move.promotion ?? ''}`;
  const playedSan = move.san;
  const fenAfter = chess.fen();

  const isExactMaster = playedUci === keyPos.gameMoveUci;
  const isExactEngine = playedUci === keyPos.bestMoveUci;

  let evalAfter: EvalScore = keyPos.evalBefore;
  let bestReplyUci: string | undefined;

  if (!isExactEngine) {
    try {
      const afterRes = await analysisEngine.analyzePosition(fenAfter, {
        depth: 12,
        maxTimeMs: 700,
        multiPV: 1,
      });
      if (afterRes?.lines[0]) {
        evalAfter = afterRes.lines[0].score;
        bestReplyUci = afterRes.lines[0].bestMoveUci;
      }
    } catch {
      // Keep baseline eval if aborted
    }
  }

  const cls = classifyMove({
    fenBefore: keyPos.fen,
    fenAfter,
    moveUci: playedUci,
    moveSan: playedSan,
    moverColor: keyPos.turn,
    evalBefore: keyPos.evalBefore,
    evalAfter,
    bestLinesBefore: keyPos.bestLines,
    isBookMove: false,
    ply: keyPos.ply,
    bestReplyUci,
  });

  const winProbBefore = evalToMoverWinProb(keyPos.evalBefore, keyPos.turn);
  const winProbAfter = evalToMoverWinProb(evalAfter, keyPos.turn);
  const winProbLoss = isExactMaster || isExactEngine ? 0 : cls.winProbLoss;

  let verdict: 'exact' | 'close' | 'wrong';
  let label: string;
  if (isExactMaster || isExactEngine || winProbLoss <= 0.5) {
    verdict = 'exact';
    label = isExactMaster && isExactEngine
      ? 'Верно! Ход гроссмейстера и выбор Stockfish'
      : isExactMaster
        ? 'Верно! Точно как в партии мастера'
        : 'Верно! Сильнейший ход по Stockfish';
  } else if (winProbLoss <= 5) {
    verdict = 'close';
    label = `Почти верно (потеря ${winProbLoss.toFixed(1)}% ≤ 5%)`;
  } else {
    verdict = 'wrong';
    label = `Неверно (потеря ${winProbLoss.toFixed(1)}%)`;
  }

  return {
    verdict,
    label,
    playedSan,
    playedUci,
    classification: isExactMaster && cls.classification !== 'brilliant' && cls.classification !== 'great'
      ? 'best'
      : cls.classification,
    winProbBefore,
    winProbAfter,
    winProbLoss,
    evalAfter,
    evalAfterText: formatEval(evalAfter),
    bestMoveSan: keyPos.bestMoveSan,
    bestMoveUci: keyPos.bestMoveUci,
    bestLineSan: keyPos.bestLineSan,
  };
}
