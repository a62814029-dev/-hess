import { Chess } from 'chessops/chess';
import { makeFen, parseFen } from 'chessops/fen';
import { makeSanAndPlay } from 'chessops/san';
import {
  makeSquare,
  makeUci,
  parseSquare,
  parseUci,
  squareFile,
  squareRank,
} from 'chessops/util';
import type { Square as OpsSquare, Role, Color as OpsColor } from 'chessops/types';
import type { PieceColor } from '../types/chess';

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;

const ROLE_TO_SHORT: Record<Role, 'p' | 'n' | 'b' | 'r' | 'q' | 'k'> = {
  pawn: 'p',
  knight: 'n',
  bishop: 'b',
  rook: 'r',
  queen: 'q',
  king: 'k',
};

const SHORT_TO_ROLE: Record<string, Role> = {
  p: 'pawn',
  n: 'knight',
  b: 'bishop',
  r: 'rook',
  q: 'queen',
  k: 'king',
};

function opsColorToShort(c: OpsColor): PieceColor {
  return c === 'white' ? 'w' : 'b';
}

function shortToOpsColor(c: PieceColor): OpsColor {
  return c === 'w' ? 'white' : 'black';
}

export interface Chess960StartSetup {
  fen: string;
  whiteBackRank: string; // e.g. "BBQNNRKR"
  rookFiles: [number, number]; // [queensideFileIdx, kingsideFileIdx]
  kingFile: number;
  positionNumber: number; // approximate label via Scharnagl index 0..959
}

/**
 * Generates a uniformly random Fischer Random (Chess960) starting position:
 * - Bishops on opposite-colored squares
 * - King strictly between the two rooks
 * - Black mirrored identically on rank 8
 * - Castling encoded in Shredder-FEN (rook file letters, e.g. "AHah")
 */
export function generateChess960Start(): Chess960StartSetup {
  const rank: (string | null)[] = Array(8).fill(null);

  // 1. Dark-square bishop (files a=0, c=2, e=4, g=6)
  const darkFiles = [0, 2, 4, 6];
  const b1 = darkFiles[Math.floor(Math.random() * darkFiles.length)];
  rank[b1] = 'B';

  // 2. Light-square bishop (files b=1, d=3, f=5, h=7)
  const lightFiles = [1, 3, 5, 7];
  const b2 = lightFiles[Math.floor(Math.random() * lightFiles.length)];
  rank[b2] = 'B';

  // 3. Queen on one of the 6 remaining empty squares
  const emptyAfterBishops = () => rank.map((v, i) => (v === null ? i : -1)).filter((i) => i >= 0);
  const qPool = emptyAfterBishops();
  const qIdx = qPool[Math.floor(Math.random() * qPool.length)];
  rank[qIdx] = 'Q';

  // 4. Two knights on 2 of the 5 remaining squares
  const nPool = emptyAfterBishops();
  const n1Pos = Math.floor(Math.random() * nPool.length);
  rank[nPool[n1Pos]] = 'N';
  nPool.splice(n1Pos, 1);
  const n2Pos = Math.floor(Math.random() * nPool.length);
  rank[nPool[n2Pos]] = 'N';

  // 5. Remaining 3 squares sorted ascending: left rook, king, right rook
  const rkr = emptyAfterBishops().sort((a, b) => a - b);
  const [leftRook, kingFile, rightRook] = rkr;
  rank[leftRook] = 'R';
  rank[kingFile] = 'K';
  rank[rightRook] = 'R';

  const whiteBackRank = rank.join('');
  const blackBackRank = whiteBackRank.toLowerCase();
  const castlingFiles = [leftRook, rightRook].sort((a, b) => a - b);
  const whiteCastling = `${FILES[castlingFiles[0]].toUpperCase()}${FILES[castlingFiles[1]].toUpperCase()}`;
  const blackCastling = whiteCastling.toLowerCase();
  const fen = `${blackBackRank}/pppppppp/8/8/8/8/PPPPPPPP/${whiteBackRank} w ${whiteCastling}${blackCastling} - 0 1`;

  // Compute Scharnagl Chess960 numbering (0..959)
  const bLightIdx = (b2 - 1) / 2;
  const bDarkIdx = b1 / 2;
  const emptyForQ = Array.from({ length: 8 }, (_, i) => i).filter((i) => i !== b1 && i !== b2);
  const qRel = emptyForQ.indexOf(qIdx);
  const emptyForN = emptyForQ.filter((i) => i !== qIdx);
  const nCoords = emptyForN
    .map((sq, idx) => (rank[sq] === 'N' ? idx : -1))
    .filter((x) => x >= 0);
  const k5nTable: Record<string, number> = {
    '0,1': 0, '0,2': 1, '0,3': 2, '0,4': 3,
    '1,2': 4, '1,3': 5, '1,4': 6,
    '2,3': 7, '2,4': 8,
    '3,4': 9,
  };
  const nCode = k5nTable[`${nCoords[0]},${nCoords[1]}`] ?? 0;
  const positionNumber = bLightIdx + 4 * (bDarkIdx + 4 * (qRel + 6 * nCode));

  return {
    fen,
    whiteBackRank,
    rookFiles: [leftRook, rightRook],
    kingFile,
    positionNumber,
  };
}

/**
 * Formats a chessops position strictly as Shredder-FEN (using rook file letters A..H / a..h)
 * so castling rights are always unambiguous for Stockfish UCI_Chess960 and chessops.
 */
export function makeShredderFen(pos: Chess): string {
  const setup = pos.toSetup();
  const baseFen = makeFen(setup);
  const parts = baseFen.split(' ');
  const whiteFiles: number[] = [];
  const blackFiles: number[] = [];
  for (const sq of setup.castlingRights) {
    const r = squareRank(sq);
    const f = squareFile(sq);
    if (r === 0) whiteFiles.push(f);
    else if (r === 7) blackFiles.push(f);
  }
  whiteFiles.sort((a, b) => a - b);
  blackFiles.sort((a, b) => a - b);
  const castling =
    whiteFiles.map((f) => FILES[f].toUpperCase()).join('') +
    blackFiles.map((f) => FILES[f]).join('');
  parts[2] = castling || '-';
  return parts.join(' ');
}

function parsePosition(fen: string): Chess | null {
  try {
    const setupRes = parseFen(fen);
    if (setupRes.isErr) return null;
    const posRes = Chess.fromSetup(setupRes.value);
    if (posRes.isErr) return null;
    return posRes.value;
  } catch {
    return null;
  }
}

function normalizeFenKey4(fen: string): string {
  return fen.trim().split(/\s+/).slice(0, 4).join(' ');
}

/**
 * Returns the exact castling rook square for a given king square and side ('a' = queenside, 'h' = kingside).
 */
export function getCastlingRookSquare(pos: Chess, color: OpsColor, side: 'a' | 'h'): OpsSquare | null {
  const rookSq = pos.castles.rook[color][side];
  return rookSq !== undefined ? rookSq : null;
}

/**
 * Resolves a UI move `{ from, to, promotion }` into a legal chessops Move.
 * Supports both official Chess960 castling (king -> own rook square) AND
 * standard king -> c1/g1 (c8/g8) shortcuts when that square is NOT already a legal 1-square king move.
 */
function resolveChess960Move(
  pos: Chess,
  from: string,
  to: string,
  promotion?: string
): { from: OpsSquare; to: OpsSquare; promotion?: Role } | null {
  const fromSq = parseSquare(from);
  const toSq = parseSquare(to);
  if (fromSq === undefined || toSq === undefined) return null;

  const piece = pos.board.get(fromSq);
  const isPromotionMove = piece?.role === 'pawn' && (to[1] === '8' || to[1] === '1');
  const promoRole = isPromotionMove && promotion ? SHORT_TO_ROLE[promotion.toLowerCase()] : undefined;
  const direct = {
    from: fromSq,
    to: toSq,
    promotion: promoRole,
  };
  if (pos.isLegal(direct)) {
    return direct;
  }

  // Fallback UX: if moving king onto c1/g1 (or c8/g8) when it's not a legal 1-square move, map to rook square
  if (piece && piece.role === 'king' && piece.color === pos.turn) {
    const rank = piece.color === 'white' ? '1' : '8';
    const file = to[0];
    if (to[1] === rank && (file === 'g' || file === 'c')) {
      const side: 'a' | 'h' = file === 'g' ? 'h' : 'a';
      const rookSq = getCastlingRookSquare(pos, piece.color, side);
      if (rookSq !== null) {
        const castleMove = { from: fromSq, to: rookSq };
        if (pos.isLegal(castleMove)) {
          return castleMove;
        }
      }
    }
  }

  return null;
}

export interface Chess960MoveRecord {
  from: string;
  to: string;
  promotion?: 'q' | 'r' | 'b' | 'n';
  uci: string;
  san: string;
  color: PieceColor;
  captured: boolean;
  isCastle: boolean;
  isEnPassant: boolean;
  fenBefore: string;
  fenAfter: string;
}

/**
 * Stateful Chess960 game engine backed strictly by `chessops`.
 * Mirrors the methods PlayMode needs without affecting chess.js normal games.
 */
export class Chess960Game {
  public readonly initialFen: string;
  private pos: Chess;
  private moveHistory: Chess960MoveRecord[] = [];
  private positionCounts = new Map<string, number>();

  constructor(startFen: string) {
    const parsed = parsePosition(startFen);
    if (!parsed) {
      throw new Error(`Неверный FEN для Шахмат 960: ${startFen}`);
    }
    this.pos = parsed;
    this.initialFen = makeShredderFen(this.pos);
    this.incrementPositionCount(this.initialFen);
  }

  private incrementPositionCount(fenStr: string) {
    const key = normalizeFenKey4(fenStr);
    this.positionCounts.set(key, (this.positionCounts.get(key) ?? 0) + 1);
  }

  private decrementPositionCount(fenStr: string) {
    const key = normalizeFenKey4(fenStr);
    const next = (this.positionCounts.get(key) ?? 1) - 1;
    if (next <= 0) this.positionCounts.delete(key);
    else this.positionCounts.set(key, next);
  }

  public fen(): string {
    return makeShredderFen(this.pos);
  }

  public turn(): PieceColor {
    return opsColorToShort(this.pos.turn);
  }

  public getPiece(sq: string): { color: PieceColor; type: 'p' | 'n' | 'b' | 'r' | 'q' | 'k' } | null {
    const parsed = parseSquare(sq);
    if (parsed === undefined) return null;
    const p = this.pos.board.get(parsed);
    if (!p) return null;
    return {
      color: opsColorToShort(p.color),
      type: ROLE_TO_SHORT[p.role],
    };
  }

  public move(opts: { from: string; to: string; promotion?: string }): Chess960MoveRecord | null {
    const resolved = resolveChess960Move(this.pos, opts.from, opts.to, opts.promotion);
    if (!resolved) return null;

    const fenBefore = this.fen();
    const moverColor = this.turn();
    const movingPiece = this.pos.board.get(resolved.from);
    const targetPiece = this.pos.board.get(resolved.to);
    const isCastle = Boolean(
      movingPiece?.role === 'king' && targetPiece?.role === 'rook' && targetPiece.color === movingPiece.color
    );
    const isEnPassant = Boolean(
      movingPiece?.role === 'pawn' && this.pos.epSquare === resolved.to && !targetPiece
    );
    const captured = !isCastle && (Boolean(targetPiece) || isEnPassant);

    const san = makeSanAndPlay(this.pos, resolved);
    const fenAfter = this.fen();
    const uci = makeUci(resolved);
    const fromStr = makeSquare(resolved.from);
    const toStr = makeSquare(resolved.to);
    const promoShort = resolved.promotion
      ? (ROLE_TO_SHORT[resolved.promotion] as 'q' | 'r' | 'b' | 'n')
      : undefined;

    const record: Chess960MoveRecord = {
      from: fromStr,
      to: toStr,
      promotion: promoShort,
      uci,
      san,
      color: moverColor,
      captured,
      isCastle,
      isEnPassant,
      fenBefore,
      fenAfter,
    };

    this.moveHistory.push(record);
    this.incrementPositionCount(fenAfter);
    return record;
  }

  public undo(): Chess960MoveRecord | null {
    const last = this.moveHistory.pop();
    if (!last) return null;
    const restored = parsePosition(last.fenBefore);
    if (!restored) return null;
    this.decrementPositionCount(last.fenAfter);
    this.pos = restored;
    return last;
  }

  public historyVerbose(): Chess960MoveRecord[] {
    return [...this.moveHistory];
  }

  public historyLength(): number {
    return this.moveHistory.length;
  }

  public isCheck(): boolean {
    return this.pos.isCheck();
  }

  public isCheckmate(): boolean {
    return this.pos.isCheckmate();
  }

  public isStalemate(): boolean {
    return this.pos.isStalemate();
  }

  public isInsufficientMaterial(): boolean {
    return this.pos.isInsufficientMaterial();
  }

  public isThreefoldRepetition(): boolean {
    const key = normalizeFenKey4(this.fen());
    return (this.positionCounts.get(key) ?? 0) >= 3;
  }

  public isFiftyMoveRule(): boolean {
    return this.pos.halfmoves >= 100;
  }

  public isGameOver(): boolean {
    return this.pos.isEnd() || this.isThreefoldRepetition() || this.isFiftyMoveRule();
  }

  public pgn(headers?: Record<string, string>, resultOverride?: string): string {
    const merged: Record<string, string> = {
      Event: 'Шахматы 960',
      Variant: 'Chess960',
      SetUp: '1',
      FEN: this.initialFen,
      Result: resultOverride ?? '*',
      ...(headers ?? {}),
    };
    const headerLines = Object.entries(merged).map(([k, v]) => `[${k} "${v}"]`);
    const parts: string[] = [];
    for (let i = 0; i < this.moveHistory.length; i++) {
      const m = this.moveHistory[i];
      if (i % 2 === 0) {
        parts.push(`${Math.floor(i / 2) + 1}. ${m.san}`);
      } else {
        parts.push(m.san);
      }
    }
    if (resultOverride && resultOverride !== '*') {
      parts.push(resultOverride);
    }
    return `${headerLines.join('\n')}\n\n${parts.join(' ')}`.trim();
  }
}

export function isChess960MoveLegal(fen: string, uciOrMove: string | { from: string; to: string; promotion?: string }): boolean {
  const pos = parsePosition(fen);
  if (!pos) return false;
  if (typeof uciOrMove === 'string') {
    const mv = parseUci(uciOrMove);
    if (!mv || !('from' in mv)) return false;
    return pos.isLegal(mv);
  }
  return Boolean(resolveChess960Move(pos, uciOrMove.from, uciOrMove.to, uciOrMove.promotion));
}

export function getChess960LegalMovesUci(fen: string): string[] {
  const pos = parsePosition(fen);
  if (!pos) return [];
  const ctx = pos.ctx();
  const list: string[] = [];
  for (const [from, dests] of pos.allDests(ctx)) {
    const piece = pos.board.get(from);
    const isPawnPromoRank = (toSq: OpsSquare) =>
      piece?.role === 'pawn' && (squareRank(toSq) === 7 || squareRank(toSq) === 0);
    for (const to of dests) {
      if (isPawnPromoRank(to)) {
        for (const role of ['queen', 'rook', 'bishop', 'knight'] as Role[]) {
          list.push(makeUci({ from, to, promotion: role }));
        }
      } else {
        list.push(makeUci({ from, to }));
      }
    }
  }
  return list;
}

export function pickRandomChess960LegalMoveUci(fen: string): string {
  const legal = getChess960LegalMovesUci(fen);
  if (legal.length === 0) return '';
  return legal[Math.floor(Math.random() * legal.length)];
}

export function pvUciToSan960(fen: string, pvUci: string[]): string[] {
  const pos = parsePosition(fen);
  if (!pos) return [];
  const result: string[] = [];
  try {
    for (const uci of pvUci) {
      const mv = parseUci(uci);
      if (!mv || !('from' in mv) || !pos.isLegal(mv)) break;
      result.push(makeSanAndPlay(pos, mv));
    }
  } catch {
    // Return partial PV
  }
  return result;
}

export function isChess960GameOver(fen: string): {
  over: boolean;
  checkmate: boolean;
  turn: PieceColor;
} {
  const pos = parsePosition(fen);
  if (!pos) return { over: true, checkmate: false, turn: 'w' };
  return {
    over: pos.isEnd() || pos.halfmoves >= 100,
    checkmate: pos.isCheckmate(),
    turn: opsColorToShort(pos.turn),
  };
}

export interface Chess960BoardHelper {
  turn: PieceColor;
  getPiece: (sq: string) => { color: PieceColor; type: 'p' | 'n' | 'b' | 'r' | 'q' | 'k' } | null;
  getLegalTargetsFrom: (sq: string) => Map<string, boolean>;
  getPseudoPremoveTargets: (from: string, color: PieceColor) => Set<string>;
  isMoveLegal: (from: string, to: string, promotion?: string) => boolean;
  isMate: boolean;
  isDraw: boolean;
  matedKingSq: string | null;
  inCheckKingSq: string | null;
  whiteKingSq: string | null;
  blackKingSq: string | null;
}

export function createChess960BoardHelper(fen: string, isDrawPosition = false): Chess960BoardHelper {
  const pos = parsePosition(fen);
  if (!pos) {
    return {
      turn: 'w',
      getPiece: () => null,
      getLegalTargetsFrom: () => new Map(),
      getPseudoPremoveTargets: () => new Set(),
      isMoveLegal: () => false,
      isMate: false,
      isDraw: isDrawPosition,
      matedKingSq: null,
      inCheckKingSq: null,
      whiteKingSq: null,
      blackKingSq: null,
    };
  }

  const whiteKingOps = pos.board.kingOf('white');
  const blackKingOps = pos.board.kingOf('black');
  const whiteKingSq = whiteKingOps !== undefined ? makeSquare(whiteKingOps) : null;
  const blackKingSq = blackKingOps !== undefined ? makeSquare(blackKingOps) : null;

  const isMate = pos.isCheckmate();
  const isDraw =
    !isMate &&
    (isDrawPosition ||
      pos.isStalemate() ||
      pos.isInsufficientMaterial() ||
      pos.halfmoves >= 100);
  const matedKingSq = isMate ? (pos.turn === 'white' ? whiteKingSq : blackKingSq) : null;
  const inCheckKingSq =
    !isMate && pos.isCheck() ? (pos.turn === 'white' ? whiteKingSq : blackKingSq) : null;

  const getPiece = (sq: string) => {
    const parsed = parseSquare(sq);
    if (parsed === undefined) return null;
    const p = pos.board.get(parsed);
    if (!p) return null;
    return {
      color: opsColorToShort(p.color),
      type: ROLE_TO_SHORT[p.role],
    };
  };

  const getLegalTargetsFrom = (sq: string): Map<string, boolean> => {
    const map = new Map<string, boolean>();
    const fromSq = parseSquare(sq);
    if (fromSq === undefined) return map;
    const piece = pos.board.get(fromSq);
    if (!piece || piece.color !== pos.turn) return map;

    const dests = pos.dests(fromSq);
    for (const toSq of dests) {
      const target = pos.board.get(toSq);
      const isCastle =
        piece.role === 'king' && target?.role === 'rook' && target.color === piece.color;
      const isEp = piece.role === 'pawn' && pos.epSquare === toSq && !target;
      const isCapture = !isCastle && (Boolean(target) || isEp);
      map.set(makeSquare(toSq), isCapture);
    }
    return map;
  };

  const getPseudoPremoveTargets = (from: string, color: PieceColor): Set<string> => {
    const targets = new Set<string>();
    const piece = getPiece(from);
    if (!piece || piece.color !== color) return targets;
    const fileIdx = from.charCodeAt(0) - 97;
    const rankIdx = Number(from[1]) - 1;
    const addIfValid = (f: number, r: number) => {
      if (f < 0 || f > 7 || r < 0 || r > 7) return;
      if (f === fileIdx && r === rankIdx) return;
      targets.add(`${FILES[f]}${r + 1}`);
    };

    switch (piece.type) {
      case 'p': {
        const dir = color === 'w' ? 1 : -1;
        const startRank = color === 'w' ? 1 : 6;
        addIfValid(fileIdx, rankIdx + dir);
        if (rankIdx === startRank) addIfValid(fileIdx, rankIdx + 2 * dir);
        addIfValid(fileIdx - 1, rankIdx + dir);
        addIfValid(fileIdx + 1, rankIdx + dir);
        break;
      }
      case 'n': {
        const jumps = [
          [1, 2], [2, 1], [2, -1], [1, -2],
          [-1, -2], [-2, -1], [-2, 1], [-1, 2],
        ];
        for (const [df, dr] of jumps) addIfValid(fileIdx + df, rankIdx + dr);
        break;
      }
      case 'b':
      case 'r':
      case 'q': {
        for (let f = 0; f < 8; f++) {
          for (let r = 0; r < 8; r++) {
            const df = Math.abs(f - fileIdx);
            const dr = Math.abs(r - rankIdx);
            const isDiag = df === dr && df > 0;
            const isLine = (df === 0) !== (dr === 0);
            if (
              (piece.type === 'b' && isDiag) ||
              (piece.type === 'r' && isLine) ||
              (piece.type === 'q' && (isDiag || isLine))
            ) {
              addIfValid(f, r);
            }
          }
        }
        break;
      }
      case 'k': {
        for (let df = -1; df <= 1; df++) {
          for (let dr = -1; dr <= 1; dr++) {
            addIfValid(fileIdx + df, rankIdx + dr);
          }
        }
        // In Chess960, allow premove castling onto any own castling rook square
        const opsColor = shortToOpsColor(color);
        const aRook = getCastlingRookSquare(pos, opsColor, 'a');
        const hRook = getCastlingRookSquare(pos, opsColor, 'h');
        if (aRook !== null) targets.add(makeSquare(aRook));
        if (hRook !== null) targets.add(makeSquare(hRook));
        break;
      }
    }
    return targets;
  };

  return {
    turn: opsColorToShort(pos.turn),
    getPiece,
    getLegalTargetsFrom,
    getPseudoPremoveTargets,
    isMoveLegal: (from: string, to: string, promotion?: string) =>
      Boolean(resolveChess960Move(pos, from, to, promotion)),
    isMate,
    isDraw,
    matedKingSq,
    inCheckKingSq,
    whiteKingSq,
    blackKingSq,
  };
}
