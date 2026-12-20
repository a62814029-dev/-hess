import { Chess } from 'chess.js';
import type {
  EngineLine,
  EvalScore,
  MoveClassificationId,
  MoveClassificationMeta,
  PieceColor,
} from '../types/chess';

export const MOVE_CLASSIFICATIONS: Record<MoveClassificationId, MoveClassificationMeta> = {
  brilliant: {
    id: 'brilliant',
    label: 'Блестящий',
    symbol: '!!',
    color: '#26C2A3',
    bgColor: '#26C2A3',
    textColor: '#ffffff',
    description: 'Неочевидная жертва фигуры, после которой позиция остаётся сильной или равной.',
  },
  great: {
    id: 'great',
    label: 'Замечательный',
    symbol: '!',
    color: '#5C8BB0',
    bgColor: '#5C8BB0',
    textColor: '#ffffff',
    description: 'Сильный и часто единственный ход, заметно превосходящий альтернативы.',
  },
  best: {
    id: 'best',
    label: 'Лучший',
    symbol: '★',
    color: '#96BC4B',
    bgColor: '#96BC4B',
    textColor: '#ffffff',
    description: 'Первый выбор движка Stockfish в этой позиции.',
  },
  excellent: {
    id: 'excellent',
    label: 'Превосходный',
    symbol: '👍',
    color: '#96BC4B',
    bgColor: '#96BC4B',
    textColor: '#ffffff',
    description: 'Почти такой же сильный, как лучший ход (потеря до 2%).',
  },
  good: {
    id: 'good',
    label: 'Хороший',
    symbol: '✓',
    color: '#96AF8B',
    bgColor: '#96AF8B',
    textColor: '#ffffff',
    description: 'Надёжный ход с небольшой потерей шанса на победу (до 5%).',
  },
  book: {
    id: 'book',
    label: 'Книга',
    symbol: '📖',
    color: '#A88865',
    bgColor: '#A88865',
    textColor: '#ffffff',
    description: 'Теоретический ход из базы дебютов ECO.',
  },
  inaccuracy: {
    id: 'inaccuracy',
    label: 'Неточность',
    symbol: '?!',
    color: '#F7C631',
    bgColor: '#F7C631',
    textColor: '#ffffff',
    description: 'Не самый точный ход (потеря 5–10% шанса на победу).',
  },
  mistake: {
    id: 'mistake',
    label: 'Ошибка',
    symbol: '?',
    color: '#E58F2A',
    bgColor: '#E58F2A',
    textColor: '#ffffff',
    description: 'Существенная ошибка (потеря 10–20% шанса на победу).',
  },
  miss: {
    id: 'miss',
    label: 'Упущенная победа',
    symbol: '✕',
    color: '#FF7769',
    bgColor: '#FF7769',
    textColor: '#ffffff',
    description: 'Была выигранная позиция, но после хода выигрыш упущен.',
  },
  blunder: {
    id: 'blunder',
    label: 'Зевок',
    symbol: '??',
    color: '#CA3431',
    bgColor: '#CA3431',
    textColor: '#ffffff',
    description: 'Грубая ошибка (потеря более 20%, потеря фигуры или пропущенный мат).',
  },
};

export function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export const CLASSIFICATION_ORDER: MoveClassificationId[] = [
  'brilliant',
  'great',
  'best',
  'excellent',
  'good',
  'book',
  'inaccuracy',
  'mistake',
  'miss',
  'blunder',
];

/**
 * Convert Stockfish score (always from White's perspective) into White's win probability 0..100
 * Using Lichess / Chess.com calibrated logistic curve.
 */
export function evalToWhiteWinProb(score: EvalScore): number {
  if (score.mate !== null) {
    if (score.mate > 0) return 100;
    if (score.mate < 0) return 0;
    return 50;
  }
  const cp = Math.max(-1500, Math.min(1500, score.cp));
  const prob = 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);
  return Math.max(0, Math.min(100, prob));
}

export function evalToMoverWinProb(score: EvalScore, moverColor: PieceColor): number {
  const whiteProb = evalToWhiteWinProb(score);
  return moverColor === 'w' ? whiteProb : 100 - whiteProb;
}

export function formatEval(score: EvalScore): string {
  if (score.mate !== null) {
    return score.mate > 0 ? `M${score.mate}` : `-M${Math.abs(score.mate)}`;
  }
  const pawns = score.cp / 100;
  if (Math.abs(pawns) < 0.05) return '0.0';
  return pawns > 0 ? `+${pawns.toFixed(1)}` : pawns.toFixed(1);
}

/**
 * Convert single move win% loss into Chess.com-style accuracy percentage (0..100)
 */
export function moveAccuracyFromLoss(winProbLoss: number): number {
  if (winProbLoss <= 0) return 100;
  const raw = 103.1668 * Math.exp(-0.04354 * winProbLoss) - 3.1669;
  return Math.max(0, Math.min(100, raw));
}

const PIECE_VALUES: Record<string, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

export function getMaterialScore(fen: string): { white: number; black: number; diff: number } {
  const boardPart = fen.split(' ')[0];
  let white = 0;
  let black = 0;
  for (const ch of boardPart) {
    const lower = ch.toLowerCase();
    const val = PIECE_VALUES[lower];
    if (!val) continue;
    if (ch === ch.toUpperCase()) white += val;
    else black += val;
  }
  return { white, black, diff: white - black };
}

export function getCapturedPieces(fen: string): {
  capturedByWhite: string[]; // black pieces missing
  capturedByBlack: string[]; // white pieces missing
  advantage: number; // + for white, - for black
} {
  const startCounts: Record<string, number> = { p: 8, n: 2, b: 2, r: 2, q: 1 };
  const whiteCounts: Record<string, number> = { p: 0, n: 0, b: 0, r: 0, q: 0 };
  const blackCounts: Record<string, number> = { p: 0, n: 0, b: 0, r: 0, q: 0 };

  const boardPart = fen.split(' ')[0];
  for (const ch of boardPart) {
    const lower = ch.toLowerCase();
    if (!(lower in startCounts)) continue;
    if (ch === ch.toUpperCase()) whiteCounts[lower]++;
    else blackCounts[lower]++;
  }

  const order = ['q', 'r', 'b', 'n', 'p'];
  const capturedByWhite: string[] = [];
  const capturedByBlack: string[] = [];

  for (const p of order) {
    const missingBlack = Math.max(0, startCounts[p] - blackCounts[p]);
    const missingWhite = Math.max(0, startCounts[p] - whiteCounts[p]);
    for (let i = 0; i < missingBlack; i++) capturedByWhite.push(p);
    for (let i = 0; i < missingWhite; i++) capturedByBlack.push(p);
  }

  const mat = getMaterialScore(fen);
  return { capturedByWhite, capturedByBlack, advantage: mat.diff };
}

/**
 * Heuristic check for whether a move sacrifices material:
 * Returns true if after the move, the moved piece (value >= 3) is attacked by a lower-value piece
 * or is left undefended/underdefended AND the opponent can profitably capture it,
 * OR if the move itself captures a lower-value piece on a defended square.
 */
function detectPotentialSacrifice(
  fenBefore: string,
  fenAfter: string,
  moveUci: string,
  moverColor: PieceColor,
  bestReplyUci?: string
): boolean {
  try {
    const before = new Chess(fenBefore);
    const after = new Chess(fenAfter);
    const from = moveUci.slice(0, 2);
    const to = moveUci.slice(2, 4);
    const promo = moveUci.length > 4 ? moveUci[4] : undefined;

    const movingPiece = before.get(from as never);
    if (!movingPiece) return false;
    const movingVal = PIECE_VALUES[movingPiece.type] ?? 0;

    // Only consider knight/bishop/rook/queen sacrifices (or big exchange sacs)
    if (movingVal < 3) return false;

    const capturedOnTarget = before.get(to as never);
    const capturedVal = capturedOnTarget ? PIECE_VALUES[capturedOnTarget.type] ?? 0 : 0;

    // Check if the moved piece landed on a square where opponent can capture it
    const oppColor = moverColor === 'w' ? 'b' : 'w';
    const oppMoves = after.moves({ verbose: true });
    const capturesOnTarget = oppMoves.filter((m) => m.to === to);

    if (capturesOnTarget.length === 0) return false;

    // If best reply captures the moved piece OR opponent has a cheaper attacker
    const lowestAttackerVal = Math.min(
      ...capturesOnTarget.map((m) => PIECE_VALUES[m.piece] ?? 99)
    );

    const isSacByCapture = bestReplyUci ? bestReplyUci.slice(2, 4) === to : false;
    const isCheaperAttacker = lowestAttackerVal < movingVal && capturedVal < movingVal;
    const isUndefended = (() => {
      // Flip turn in fenAfter to see if mover defends `to`
      const parts = fenAfter.split(' ');
      parts[1] = moverColor;
      parts[3] = '-';
      try {
        const test = new Chess(parts.join(' '));
        return !test.isAttacked(to as never, moverColor);
      } catch {
        return false;
      }
    })();

    const isRealGiveaway = (isUndefended && capturedVal < movingVal) || isCheaperAttacker;
    return !promo && (isRealGiveaway || (isSacByCapture && capturedVal < movingVal)) && oppColor !== moverColor;
  } catch {
    return false;
  }
}

export interface ClassifyMoveInput {
  fenBefore: string;
  fenAfter: string;
  moveUci: string;
  moveSan: string;
  moverColor: PieceColor;
  evalBefore: EvalScore;
  evalAfter: EvalScore;
  bestLinesBefore: EngineLine[];
  isBookMove: boolean;
  ply: number;
  bestReplyUci?: string;
}

export function classifyMove(input: ClassifyMoveInput): {
  classification: MoveClassificationId;
  winProbBefore: number;
  winProbAfter: number;
  winProbLoss: number;
  isSacrifice: boolean;
} {
  const {
    fenBefore,
    fenAfter,
    moveUci,
    moverColor,
    evalBefore,
    evalAfter,
    bestLinesBefore,
    isBookMove,
    ply,
    bestReplyUci,
  } = input;

  const winProbBefore = evalToMoverWinProb(evalBefore, moverColor);
  const winProbAfter = evalToMoverWinProb(evalAfter, moverColor);
  const rawLoss = winProbBefore - winProbAfter;
  const winProbLoss = Math.max(0, rawLoss);

  // Check if book move (only in opening phase)
  if (isBookMove && ply <= 24) {
    return {
      classification: 'book',
      winProbBefore,
      winProbAfter,
      winProbLoss,
      isSacrifice: false,
    };
  }

  const topLine = bestLinesBefore[0];
  const secondLine = bestLinesBefore[1];
  const isEngineBest = topLine ? topLine.bestMoveUci === moveUci : false;

  // Check if move is a real sacrifice
  const isSacrifice =
    ply >= 6 &&
    detectPotentialSacrifice(fenBefore, fenAfter, moveUci, moverColor, bestReplyUci);

  // 1) Brilliant (!!): piece sacrifice + position stays >= ~equal (winProbAfter >= 46%) + small loss (<= 4%)
  if (isSacrifice && winProbAfter >= 46 && winProbLoss <= 4.5 && (isEngineBest || winProbLoss <= 2.5)) {
    return {
      classification: 'brilliant',
      winProbBefore,
      winProbAfter,
      winProbLoss,
      isSacrifice: true,
    };
  }

  // 2) Missed Win: previously clearly winning (>= 75% winProb or forced mate) and now no longer winning (< 60%)
  const hadForcedMate =
    evalBefore.mate !== null &&
    ((moverColor === 'w' && evalBefore.mate > 0) || (moverColor === 'b' && evalBefore.mate < 0));
  const keptForcedMate =
    evalAfter.mate !== null &&
    ((moverColor === 'w' && evalAfter.mate > 0) || (moverColor === 'b' && evalAfter.mate < 0));

  if (
    (hadForcedMate && !keptForcedMate && winProbAfter < 65) ||
    (winProbBefore >= 75 && winProbAfter < 60 && winProbLoss >= 15 && winProbLoss <= 38)
  ) {
    return {
      classification: 'miss',
      winProbBefore,
      winProbAfter,
      winProbLoss,
      isSacrifice,
    };
  }

  // 3) Check blunder (including allowing opponent forced mate!)
  const allowedMate =
    !hadForcedMate &&
    evalAfter.mate !== null &&
    ((moverColor === 'w' && evalAfter.mate < 0) || (moverColor === 'b' && evalAfter.mate > 0));

  if (allowedMate || winProbLoss > 20) {
    return {
      classification: 'blunder',
      winProbBefore,
      winProbAfter,
      winProbLoss,
      isSacrifice,
    };
  }

  // 4) Great Move (!): engine best move and 2nd best is noticeably worse (>= 10% win prob gap)
  if (isEngineBest && secondLine) {
    const secondProb = evalToMoverWinProb(secondLine.score, moverColor);
    if (winProbBefore - secondProb >= 10 && winProbAfter >= 42) {
      return {
        classification: 'great',
        winProbBefore,
        winProbAfter,
        winProbLoss,
        isSacrifice,
      };
    }
  }

  // 5) Best (★)
  if (isEngineBest) {
    return {
      classification: 'best',
      winProbBefore,
      winProbAfter,
      winProbLoss,
      isSacrifice,
    };
  }

  // 6) Threshold-based categories matching user spec
  if (winProbLoss <= 2) {
    return { classification: 'excellent', winProbBefore, winProbAfter, winProbLoss, isSacrifice };
  }
  if (winProbLoss <= 5) {
    return { classification: 'good', winProbBefore, winProbAfter, winProbLoss, isSacrifice };
  }
  if (winProbLoss <= 10) {
    return { classification: 'inaccuracy', winProbBefore, winProbAfter, winProbLoss, isSacrifice };
  }
  if (winProbLoss <= 20) {
    return { classification: 'mistake', winProbBefore, winProbAfter, winProbLoss, isSacrifice };
  }

  return { classification: 'blunder', winProbBefore, winProbAfter, winProbLoss, isSacrifice };
}

export function createEmptyCounts(): Record<MoveClassificationId, number> {
  return {
    brilliant: 0,
    great: 0,
    best: 0,
    excellent: 0,
    good: 0,
    book: 0,
    inaccuracy: 0,
    mistake: 0,
    miss: 0,
    blunder: 0,
  };
}
