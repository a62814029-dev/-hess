import { Chess } from 'chess.js';

export type PieceCode =
  | 'wK'
  | 'wQ'
  | 'wR'
  | 'wB'
  | 'wN'
  | 'wP'
  | 'bK'
  | 'bQ'
  | 'bR'
  | 'bB'
  | 'bN'
  | 'bP';

export type SideColor = 'w' | 'b';

export type BoardMap = Record<string, PieceCode>;

export const STANDARD_START_FEN =
  'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

export const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;
export const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'] as const;

const PIECE_TO_FEN: Record<PieceCode, string> = {
  wK: 'K',
  wQ: 'Q',
  wR: 'R',
  wB: 'B',
  wN: 'N',
  wP: 'P',
  bK: 'k',
  bQ: 'q',
  bR: 'r',
  bB: 'b',
  bN: 'n',
  bP: 'p',
};

const FEN_TO_PIECE: Record<string, PieceCode> = {
  K: 'wK',
  Q: 'wQ',
  R: 'wR',
  B: 'wB',
  N: 'wN',
  P: 'wP',
  k: 'bK',
  q: 'bQ',
  r: 'bR',
  b: 'bB',
  n: 'bN',
  p: 'bP',
};

export function squareToCoords(sq: string): [number, number] {
  const file = sq.charCodeAt(0) - 97; // a=0..h=7
  const rank = parseInt(sq[1], 10) - 1; // 1=0..8=7
  return [file, rank];
}

export function coordsToSquare(file: number, rank: number): string | null {
  if (file < 0 || file > 7 || rank < 0 || rank > 7) return null;
  return `${FILES[file]}${rank + 1}`;
}

export function inferCastlingRights(board: BoardMap): string {
  let rights = '';
  if (board.e1 === 'wK') {
    if (board.h1 === 'wR') rights += 'K';
    if (board.a1 === 'wR') rights += 'Q';
  }
  if (board.e8 === 'bK') {
    if (board.h8 === 'bR') rights += 'k';
    if (board.a8 === 'bR') rights += 'q';
  }
  return rights || '-';
}

export function boardMapToFen(
  board: BoardMap,
  turn: SideColor,
  options?: {
    castling?: string;
    enPassant?: string;
    halfMove?: number;
    fullMove?: number;
  }
): string {
  const rows: string[] = [];
  for (let r = 7; r >= 0; r--) {
    let empty = 0;
    let row = '';
    for (let f = 0; f < 8; f++) {
      const sq = `${FILES[f]}${r + 1}`;
      const piece = board[sq];
      if (!piece) {
        empty++;
      } else {
        if (empty > 0) {
          row += String(empty);
          empty = 0;
        }
        row += PIECE_TO_FEN[piece];
      }
    }
    if (empty > 0) row += String(empty);
    rows.push(row);
  }

  const castling = options?.castling ?? inferCastlingRights(board);
  const enPassant = options?.enPassant ?? '-';
  const halfMove = options?.halfMove ?? 0;
  const fullMove = options?.fullMove ?? 1;

  return `${rows.join('/')} ${turn} ${castling} ${enPassant} ${halfMove} ${fullMove}`;
}

export function parseFenToBoard(
  rawFen: string
):
  | {
      ok: true;
      board: BoardMap;
      turn: SideColor;
      castling: string;
      enPassant: string;
      halfMove: number;
      fullMove: number;
    }
  | { ok: false; error: string } {
  const trimmed = rawFen.trim();
  if (!trimmed) {
    return { ok: false, error: 'Введите строку FEN.' };
  }

  const parts = trimmed.split(/\s+/);
  if (parts.length < 1 || parts.length > 6) {
    return {
      ok: false,
      error: 'Неверный формат FEN: ожидается от 1 до 6 полей, разделённых пробелом.',
    };
  }

  const placement = parts[0];
  const rankStrings = placement.split('/');
  if (rankStrings.length !== 8) {
    return {
      ok: false,
      error: `Неверный формат FEN: должно быть 8 горизонталей (сейчас ${rankStrings.length}).`,
    };
  }

  const board: BoardMap = {};
  for (let i = 0; i < 8; i++) {
    const rankStr = rankStrings[i];
    const rankNum = 8 - i;
    let fileIdx = 0;

    for (let j = 0; j < rankStr.length; j++) {
      const ch = rankStr[j];
      if (ch >= '1' && ch <= '8') {
        fileIdx += parseInt(ch, 10);
      } else {
        const piece = FEN_TO_PIECE[ch];
        if (!piece) {
          return {
            ok: false,
            error: `Неизвестный символ фигуры «${ch}» в ${rankNum}-й горизонтали.`,
          };
        }
        if (fileIdx >= 8) {
          return {
            ok: false,
            error: `Слишком много полей в ${rankNum}-й горизонтали.`,
          };
        }
        board[`${FILES[fileIdx]}${rankNum}`] = piece;
        fileIdx++;
      }
    }

    if (fileIdx !== 8) {
      return {
        ok: false,
        error: `В ${rankNum}-й горизонтали должно быть ровно 8 полей (сейчас ${fileIdx}).`,
      };
    }
  }

  let turn: SideColor = 'w';
  if (parts[1] !== undefined) {
    if (parts[1] !== 'w' && parts[1] !== 'b') {
      return {
        ok: false,
        error: 'Неверное поле очереди хода в FEN: должно быть «w» (белые) или «b» (чёрные).',
      };
    }
    turn = parts[1];
  }

  let castling = inferCastlingRights(board);
  if (parts[2] !== undefined) {
    if (parts[2] === '-') {
      castling = '-';
    } else if (/^[KQkq]{1,4}$/.test(parts[2]) && new Set(parts[2]).size === parts[2].length) {
      castling = parts[2];
    } else {
      return {
        ok: false,
        error: 'Неверное поле рокировки в FEN (допустимы «-» или комбинация KQkq).',
      };
    }
  }

  let enPassant = '-';
  if (parts[3] !== undefined) {
    if (parts[3] === '-' || /^[a-h][36]$/.test(parts[3])) {
      enPassant = parts[3];
    } else {
      return {
        ok: false,
        error: 'Неверное поле взятия на проходе в FEN (допустимы «-» или поле на 3-й/6-й горизонтали).',
      };
    }
  }

  let halfMove = 0;
  if (parts[4] !== undefined) {
    if (!/^\d+$/.test(parts[4])) {
      return {
        ok: false,
        error: 'Неверный счётчик полуходов в FEN: ожидается целое неотрицательное число.',
      };
    }
    halfMove = parseInt(parts[4], 10);
  }

  let fullMove = 1;
  if (parts[5] !== undefined) {
    if (!/^\d+$/.test(parts[5]) || parseInt(parts[5], 10) < 1) {
      return {
        ok: false,
        error: 'Неверный номер хода в FEN: ожидается целое число не меньше 1.',
      };
    }
    fullMove = parseInt(parts[5], 10);
  }

  return { ok: true, board, turn, castling, enPassant, halfMove, fullMove };
}

export function getStandardStartBoard(): BoardMap {
  const parsed = parseFenToBoard(STANDARD_START_FEN);
  return parsed.ok ? parsed.board : {};
}

/**
 * Geometric check: is `targetSquare` attacked by any piece of `attackerColor`?
 * Independent of `chess.js` constructor rules so we can accurately report why
 * a position is illegal without throwing.
 */
function isSquareAttackedBy(
  board: BoardMap,
  targetSquare: string,
  attackerColor: SideColor
): boolean {
  const [tf, tr] = squareToCoords(targetSquare);

  // Pawn attacks
  const pawnDir = attackerColor === 'w' ? -1 : 1; // pawn sits behind target in attack direction
  for (const df of [-1, 1]) {
    const sq = coordsToSquare(tf + df, tr + pawnDir);
    if (sq && board[sq] === `${attackerColor}P`) return true;
  }

  // Knight attacks
  const knightMoves: [number, number][] = [
    [-2, -1], [-2, 1], [-1, -2], [-1, 2],
    [1, -2], [1, 2], [2, -1], [2, 1],
  ];
  for (const [df, dr] of knightMoves) {
    const sq = coordsToSquare(tf + df, tr + dr);
    if (sq && board[sq] === `${attackerColor}N`) return true;
  }

  // King attacks
  for (let df = -1; df <= 1; df++) {
    for (let dr = -1; dr <= 1; dr++) {
      if (df === 0 && dr === 0) continue;
      const sq = coordsToSquare(tf + df, tr + dr);
      if (sq && board[sq] === `${attackerColor}K`) return true;
    }
  }

  // Orthogonal rays (rook / queen)
  const orthoDirs: [number, number][] = [
    [1, 0], [-1, 0], [0, 1], [0, -1],
  ];
  for (const [df, dr] of orthoDirs) {
    let f = tf + df;
    let r = tr + dr;
    while (f >= 0 && f <= 7 && r >= 0 && r <= 7) {
      const sq = `${FILES[f]}${r + 1}`;
      const p = board[sq];
      if (p) {
        if (p === `${attackerColor}R` || p === `${attackerColor}Q`) return true;
        break;
      }
      f += df;
      r += dr;
    }
  }

  // Diagonal rays (bishop / queen)
  const diagDirs: [number, number][] = [
    [1, 1], [1, -1], [-1, 1], [-1, -1],
  ];
  for (const [df, dr] of diagDirs) {
    let f = tf + df;
    let r = tr + dr;
    while (f >= 0 && f <= 7 && r >= 0 && r <= 7) {
      const sq = `${FILES[f]}${r + 1}`;
      const p = board[sq];
      if (p) {
        if (p === `${attackerColor}B` || p === `${attackerColor}Q`) return true;
        break;
      }
      f += df;
      r += dr;
    }
  }

  return false;
}

export type PositionValidationResult =
  | { ok: true; fen: string }
  | { ok: false; error: string };

export function validatePositionForBot(
  board: BoardMap,
  turn: SideColor,
  options?: { castling?: string; enPassant?: string; halfMove?: number; fullMove?: number }
): PositionValidationResult {
  const whiteKings: string[] = [];
  const blackKings: string[] = [];
  const whitePawns: string[] = [];
  const blackPawns: string[] = [];
  const invalidRankPawns: string[] = [];

  for (const [sq, piece] of Object.entries(board)) {
    if (piece === 'wK') whiteKings.push(sq);
    else if (piece === 'bK') blackKings.push(sq);
    else if (piece === 'wP') {
      whitePawns.push(sq);
      if (sq[1] === '1' || sq[1] === '8') invalidRankPawns.push(sq);
    } else if (piece === 'bP') {
      blackPawns.push(sq);
      if (sq[1] === '1' || sq[1] === '8') invalidRankPawns.push(sq);
    }
  }

  if (whiteKings.length === 0) {
    return { ok: false, error: 'На доске отсутствует белый король.' };
  }
  if (blackKings.length === 0) {
    return { ok: false, error: 'На доске отсутствует чёрный король.' };
  }
  if (whiteKings.length > 1) {
    return {
      ok: false,
      error: `На доске слишком много белых королей (${whiteKings.length}). Должен быть ровно один.`,
    };
  }
  if (blackKings.length > 1) {
    return {
      ok: false,
      error: `На доске слишком много чёрных королей (${blackKings.length}). Должен быть ровно один.`,
    };
  }

  const [wkf, wkr] = squareToCoords(whiteKings[0]);
  const [bkf, bkr] = squareToCoords(blackKings[0]);
  if (Math.abs(wkf - bkf) <= 1 && Math.abs(wkr - bkr) <= 1) {
    return {
      ok: false,
      error: 'Короли не могут стоять на соседних полях.',
    };
  }

  if (invalidRankPawns.length > 0) {
    const list = invalidRankPawns.sort().join(', ');
    return {
      ok: false,
      error: `Пешка не может находиться на 1-й или 8-й горизонтали (${list}).`,
    };
  }

  if (whitePawns.length > 8) {
    return {
      ok: false,
      error: `У белых слишком много пешек (${whitePawns.length}). Максимум — 8.`,
    };
  }
  if (blackPawns.length > 8) {
    return {
      ok: false,
      error: `У чёрных слишком много пешек (${blackPawns.length}). Максимум — 8.`,
    };
  }

  // Non-moving side must not already be in check
  const opponentColor: SideColor = turn === 'w' ? 'b' : 'w';
  const opponentKingSq = opponentColor === 'w' ? whiteKings[0] : blackKings[0];
  if (isSquareAttackedBy(board, opponentKingSq, turn)) {
    const sideLabel = opponentColor === 'w' ? 'белых' : 'чёрных';
    const moverLabel = turn === 'w' ? 'белых' : 'чёрных';
    return {
      ok: false,
      error: `Король ${sideLabel} уже под шахом, но сейчас очередь хода ${moverLabel}. Такая позиция невозможна.`,
    };
  }

  // Sanitize castling rights to match actual king/rook positions
  const inferred = inferCastlingRights(board);
  let safeCastling = inferred;
  if (options?.castling !== undefined) {
    if (options.castling === '-') {
      safeCastling = '-';
    } else {
      safeCastling = [...options.castling].filter((c) => inferred.includes(c)).join('') || '-';
    }
  }

  const candidateFen = boardMapToFen(board, turn, {
    castling: safeCastling,
    enPassant: options?.enPassant ?? '-',
    halfMove: options?.halfMove ?? 0,
    fullMove: options?.fullMove ?? 1,
  });

  let game: Chess;
  try {
    game = new Chess(candidateFen);
  } catch {
    // Retry without enPassant in case a user pasted a stale ep square after editing board
    const fallbackFen = boardMapToFen(board, turn, {
      castling: safeCastling,
      enPassant: '-',
      halfMove: options?.halfMove ?? 0,
      fullMove: options?.fullMove ?? 1,
    });
    try {
      game = new Chess(fallbackFen);
    } catch {
      return {
        ok: false,
        error: 'Позиция нарушает правила шахмат и не может быть загружена.',
      };
    }
  }

  const legalMoves = game.moves();
  if (game.isCheckmate()) {
    const loser = turn === 'w' ? 'белым' : 'чёрным';
    return { ok: false, error: `В этой позиции уже мат ${loser}.` };
  }
  if (game.isStalemate()) {
    return { ok: false, error: 'В этой позиции уже пат — нет легальных ходов.' };
  }
  if (legalMoves.length === 0) {
    return { ok: false, error: 'В этой позиции нет ни одного легального хода.' };
  }

  return { ok: true, fen: game.fen() };
}
