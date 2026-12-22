import { Chess } from 'chess.js';
import masterGamesRaw from './masterGames.json';
import type { PieceColor } from '../types/chess';

export interface MasterGameRecord {
  id: string;
  white: string;
  whiteRating: number;
  black: string;
  blackRating: number;
  year: number;
  winner: 'white' | 'black' | 'draw';
  openingMovesUci: string[];
  sanMoves: string[];
  uciMoves: string[];
  pgn: string;
}

export interface ValidatedGamePly {
  ply: number; // 1-indexed move number in half-moves
  moveNumber: number;
  turn: PieceColor;
  fenBefore: string;
  fenAfter: string;
  san: string;
  uci: string;
  from: string;
  to: string;
  isCapture: boolean;
  isCheck: boolean;
  pieceCount: number;
}

export const CURATED_MASTER_GAMES: MasterGameRecord[] = masterGamesRaw as MasterGameRecord[];

export function getMasterGameById(id: string): MasterGameRecord | undefined {
  return CURATED_MASTER_GAMES.find((g) => g.id === id);
}

/**
 * Replays every single move of a master game strictly through chess.js.
 * Any invalid move halts parsing cleanly; never invents or guesses moves.
 */
export function parseValidatedGamePlies(game: MasterGameRecord): ValidatedGamePly[] {
  const chess = new Chess();
  const plies: ValidatedGamePly[] = [];

  for (let i = 0; i < game.sanMoves.length; i++) {
    const fenBefore = chess.fen();
    const move = chess.move(game.sanMoves[i]);
    if (!move) break;
    const fenAfter = chess.fen();
    const boardPart = fenBefore.split(' ')[0];
    const pieceCount = boardPart.replace(/[^a-zA-Z]/g, '').length;
    plies.push({
      ply: i + 1,
      moveNumber: Math.floor(i / 2) + 1,
      turn: move.color,
      fenBefore,
      fenAfter,
      san: move.san,
      uci: `${move.from}${move.to}${move.promotion ?? ''}`,
      from: move.from,
      to: move.to,
      isCapture: move.isCapture(),
      isCheck: chess.inCheck(),
      pieceCount,
    });
  }

  return plies;
}

/**
 * Parses an external PGN string through chess.js and produces a validated MasterGameRecord.
 */
export function parseExternalPgnToMasterGame(
  pgnText: string,
  fallbackMeta?: Partial<MasterGameRecord>
): MasterGameRecord | null {
  try {
    const chess = new Chess();
    chess.loadPgn(pgnText);
    const history = chess.history({ verbose: true });
    if (history.length < 20) return null;

    const headers = chess.getHeaders();
    const resultStr = headers.Result || '';
    const winner: 'white' | 'black' | 'draw' =
      resultStr === '1-0'
        ? 'white'
        : resultStr === '0-1'
          ? 'black'
          : fallbackMeta?.winner || 'draw';

    return {
      id: fallbackMeta?.id || `ext-${Date.now()}`,
      white: headers.White || fallbackMeta?.white || 'White',
      whiteRating: Number(headers.WhiteElo) || fallbackMeta?.whiteRating || 0,
      black: headers.Black || fallbackMeta?.black || 'Black',
      blackRating: Number(headers.BlackElo) || fallbackMeta?.blackRating || 0,
      year: Number((headers.Date || '').slice(0, 4)) || fallbackMeta?.year || 2020,
      winner,
      openingMovesUci: fallbackMeta?.openingMovesUci || history.slice(0, 6).map((m) => `${m.from}${m.to}${m.promotion ?? ''}`),
      sanMoves: history.map((m) => m.san),
      uciMoves: history.map((m) => `${m.from}${m.to}${m.promotion ?? ''}`),
      pgn: pgnText.trim(),
    };
  } catch {
    return null;
  }
}

/**
 * Fetches real master games from Lichess Masters Explorer API and validates every move via chess.js.
 */
export async function fetchLichessMasterGameById(id: string): Promise<MasterGameRecord | null> {
  const existing = getMasterGameById(id);
  if (existing) return existing;
  try {
    const res = await fetch(`https://explorer.lichess.ovh/masters/pgn/${encodeURIComponent(id)}`);
    if (!res.ok) return null;
    const pgn = await res.text();
    return parseExternalPgnToMasterGame(pgn, { id });
  } catch {
    return null;
  }
}

export async function fetchLichessMasterGamesByMoves(
  uciPrefix: string[],
  limit = 4
): Promise<MasterGameRecord[]> {
  try {
    const url = `https://explorer.lichess.ovh/masters?play=${encodeURIComponent(uciPrefix.join(','))}&topGames=${limit}`;
    const res = await fetch(url);
    if (!res.ok) return [];
    const data = await res.json();
    const topGames = Array.isArray(data?.topGames) ? data.topGames : [];
    const results: MasterGameRecord[] = [];
    for (const g of topGames.slice(0, limit)) {
      const pgnRes = await fetch(`https://explorer.lichess.ovh/masters/pgn/${encodeURIComponent(g.id)}`);
      if (!pgnRes.ok) continue;
      const pgn = await pgnRes.text();
      const parsed = parseExternalPgnToMasterGame(pgn, {
        id: g.id,
        white: g.white?.name,
        whiteRating: g.white?.rating,
        black: g.black?.name,
        blackRating: g.black?.rating,
        year: g.year,
        winner: g.winner === 'white' || g.winner === 'black' ? g.winner : 'draw',
        openingMovesUci: uciPrefix,
      });
      if (parsed) results.push(parsed);
    }
    return results;
  } catch {
    return [];
  }
}
