import { Chess } from 'chess.js';
import type { PieceColor } from '../types/chess';

export type PuzzleAngle = 'mateIn1' | 'mateIn2' | 'fork' | 'pin';

export interface PuzzleAngleOption {
  id: PuzzleAngle;
  label: string;
  shortLabel: string;
  hint: string;
}

export const PUZZLE_ANGLES: PuzzleAngleOption[] = [
  { id: 'mateIn1', label: 'Мат в 1', shortLabel: 'Мат 1', hint: 'Найдите матовый ход' },
  { id: 'mateIn2', label: 'Мат в 2', shortLabel: 'Мат 2', hint: 'Поставьте мат в два хода' },
  { id: 'fork', label: 'Вилка', shortLabel: 'Вилка', hint: 'Атакуйте две цели сразу' },
  { id: 'pin', label: 'Связка', shortLabel: 'Связка', hint: 'Используйте связку фигуры' },
];

export interface LoadedLichessPuzzle {
  id: string;
  rating: number;
  plays: number;
  angle: PuzzleAngle;
  themes: string[];
  fen: string;
  playerColor: PieceColor;
  solutionUci: string[];
  lastMove: { from: string; to: string } | null;
}

export interface PuzzleStreakStats {
  currentStreak: number;
  bestStreak: number;
  totalSolved: number;
}

const PUZZLE_STATS_KEY = 'knightly_puzzles_stats_v1';
const PUZZLE_ANGLE_KEY = 'knightly_puzzles_angle_v1';

export function loadPuzzleStats(): PuzzleStreakStats {
  try {
    const raw = localStorage.getItem(PUZZLE_STATS_KEY);
    if (!raw) return { currentStreak: 0, bestStreak: 0, totalSolved: 0 };
    const parsed = JSON.parse(raw) as Partial<PuzzleStreakStats>;
    const currentStreak =
      typeof parsed.currentStreak === 'number' && Number.isFinite(parsed.currentStreak) && parsed.currentStreak >= 0
        ? Math.floor(parsed.currentStreak)
        : 0;
    const bestStreak =
      typeof parsed.bestStreak === 'number' && Number.isFinite(parsed.bestStreak) && parsed.bestStreak >= 0
        ? Math.max(currentStreak, Math.floor(parsed.bestStreak))
        : currentStreak;
    const totalSolved =
      typeof parsed.totalSolved === 'number' && Number.isFinite(parsed.totalSolved) && parsed.totalSolved >= 0
        ? Math.floor(parsed.totalSolved)
        : 0;
    return { currentStreak, bestStreak, totalSolved };
  } catch {
    return { currentStreak: 0, bestStreak: 0, totalSolved: 0 };
  }
}

export function savePuzzleStats(stats: PuzzleStreakStats): void {
  try {
    localStorage.setItem(PUZZLE_STATS_KEY, JSON.stringify(stats));
  } catch {
    // ignore storage quota errors
  }
}

export function loadSavedPuzzleAngle(): PuzzleAngle {
  try {
    const raw = localStorage.getItem(PUZZLE_ANGLE_KEY);
    if (raw === 'mateIn1' || raw === 'mateIn2' || raw === 'fork' || raw === 'pin') {
      return raw;
    }
  } catch {
    // ignore
  }
  return 'mateIn1';
}

export function savePuzzleAngle(angle: PuzzleAngle): void {
  try {
    localStorage.setItem(PUZZLE_ANGLE_KEY, angle);
  } catch {
    // ignore
  }
}

interface RawLichessPuzzleResponse {
  game?: {
    id?: string;
    pgn?: string;
  };
  puzzle?: {
    id?: string;
    rating?: number;
    plays?: number;
    initialPly?: number;
    solution?: unknown;
    themes?: unknown;
  };
}

function parseUci(uci: string): { from: string; to: string; promotion?: string } | null {
  const clean = uci.trim().toLowerCase();
  if (clean.length < 4 || clean.length > 5) return null;
  const from = clean.slice(0, 2);
  const to = clean.slice(2, 4);
  if (!/^[a-h][1-8]$/.test(from) || !/^[a-h][1-8]$/.test(to)) return null;
  const promotion = clean.length === 5 ? clean[4] : undefined;
  if (promotion && !['q', 'r', 'b', 'n'].includes(promotion)) return null;
  return { from, to, promotion };
}

function isSolutionChainLegal(startFen: string, solutionUci: string[]): boolean {
  if (solutionUci.length === 0) return false;
  const sim = new Chess(startFen);
  for (const raw of solutionUci) {
    const parsed = parseUci(raw);
    if (!parsed) return false;
    try {
      const moved = sim.move({
        from: parsed.from,
        to: parsed.to,
        promotion: parsed.promotion,
      });
      if (!moved) return false;
    } catch {
      return false;
    }
  }
  return true;
}

function buildPositionFromPgn(
  pgn: string,
  initialPly: number | undefined,
  solutionUci: string[]
): { fen: string; playerColor: PieceColor; lastMove: { from: string; to: string } | null } | null {
  const trimmed = pgn.trim();
  if (!trimmed) return null;

  const fullGame = new Chess();
  try {
    fullGame.loadPgn(trimmed);
  } catch {
    // Fallback: replay raw SAN tokens
    const tokens = trimmed
      .replace(/\{[^}]*\}/g, ' ')
      .replace(/\d+\.(\.\.)?/g, ' ')
      .split(/\s+/)
      .filter((t) => t && !['1-0', '0-1', '1/2-1/2', '*'].includes(t));
    if (tokens.length === 0) return null;
    for (const san of tokens) {
      try {
        if (!fullGame.move(san)) return null;
      } catch {
        return null;
      }
    }
  }

  const verbose = fullGame.history({ verbose: true });
  if (verbose.length === 0) return null;

  // Candidate ply counts: end of game.pgn (standard Lichess API format),
  // plus initialPly + 1 and initialPly as safe fallbacks.
  const candidates: number[] = [verbose.length];
  if (typeof initialPly === 'number' && Number.isFinite(initialPly)) {
    const plusOne = Math.floor(initialPly) + 1;
    const exact = Math.floor(initialPly);
    if (plusOne >= 1 && plusOne <= verbose.length && !candidates.includes(plusOne)) {
      candidates.push(plusOne);
    }
    if (exact >= 1 && exact <= verbose.length && !candidates.includes(exact)) {
      candidates.push(exact);
    }
  }

  for (const plyCount of candidates) {
    const replay = new Chess();
    let lastMove: { from: string; to: string } | null = null;
    let ok = true;
    for (let i = 0; i < plyCount; i++) {
      const mv = verbose[i];
      try {
        const applied = replay.move({ from: mv.from, to: mv.to, promotion: mv.promotion });
        if (!applied) {
          ok = false;
          break;
        }
        lastMove = { from: applied.from, to: applied.to };
      } catch {
        ok = false;
        break;
      }
    }
    if (!ok) continue;

    const fen = replay.fen();
    // Explicitly verify that the first solution move is legal in this position (and full chain is valid).
    const first = parseUci(solutionUci[0]);
    if (!first) return null;
    const firstCheck = new Chess(fen);
    try {
      const legalFirst = firstCheck.move({
        from: first.from,
        to: first.to,
        promotion: first.promotion,
      });
      if (!legalFirst) continue;
    } catch {
      continue;
    }

    if (isSolutionChainLegal(fen, solutionUci)) {
      return {
        fen,
        playerColor: replay.turn(),
        lastMove,
      };
    }
  }

  return null;
}

export class PuzzleFetchError extends Error {
  readonly kind: 'offline' | 'timeout' | 'server' | 'invalid';
  constructor(kind: 'offline' | 'timeout' | 'server' | 'invalid', message: string) {
    super(message);
    this.name = 'PuzzleFetchError';
    this.kind = kind;
  }
}

export async function fetchLichessPuzzle(
  angle: PuzzleAngle,
  options?: { signal?: AbortSignal; excludeIds?: Set<string> }
): Promise<LoadedLichessPuzzle> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new PuzzleFetchError(
      'offline',
      'Нет подключения к интернету. Проверьте сеть и попробуйте снова.'
    );
  }

  const maxAttempts = 3;
  let lastError: PuzzleFetchError | null = null;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const timeoutController = new AbortController();
    const timeoutId = window.setTimeout(() => timeoutController.abort(), 10000);
    const onExternalAbort = () => timeoutController.abort();
    if (options?.signal) {
      if (options.signal.aborted) {
        window.clearTimeout(timeoutId);
        throw new DOMException('Aborted', 'AbortError');
      }
      options.signal.addEventListener('abort', onExternalAbort, { once: true });
    }

    try {
      const url = `https://lichess.org/api/puzzle/next?angle=${encodeURIComponent(angle)}`;
      const res = await fetch(url, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        cache: 'no-store',
        signal: timeoutController.signal,
      });

      if (!res.ok) {
        if (res.status === 429) {
          throw new PuzzleFetchError(
            'server',
            'Слишком много запросов к Lichess. Подождите несколько секунд и повторите.'
          );
        }
        throw new PuzzleFetchError(
          'server',
          `Сервер Lichess не отвечает (ошибка ${res.status}). Попробуйте чуть позже.`
        );
      }

      const data = (await res.json()) as RawLichessPuzzleResponse;
      const pgn = typeof data?.game?.pgn === 'string' ? data.game.pgn : '';
      const puzzleId =
        typeof data?.puzzle?.id === 'string' && data.puzzle.id ? data.puzzle.id : '';
      const solutionUci = Array.isArray(data?.puzzle?.solution)
        ? data.puzzle.solution.filter((m): m is string => typeof m === 'string')
        : [];
      const rating =
        typeof data?.puzzle?.rating === 'number' && Number.isFinite(data.puzzle.rating)
          ? Math.round(data.puzzle.rating)
          : 0;
      const plays =
        typeof data?.puzzle?.plays === 'number' && Number.isFinite(data.puzzle.plays)
          ? data.puzzle.plays
          : 0;
      const themes = Array.isArray(data?.puzzle?.themes)
        ? data.puzzle.themes.filter((t): t is string => typeof t === 'string')
        : [];

      if (!pgn || solutionUci.length === 0 || !puzzleId) {
        lastError = new PuzzleFetchError(
          'invalid',
          'Получены неполные данные задачи от Lichess. Попробуйте загрузить следующую.'
        );
        continue;
      }

      const built = buildPositionFromPgn(pgn, data.puzzle?.initialPly, solutionUci);
      if (!built) {
        lastError = new PuzzleFetchError(
          'invalid',
          'Не удалось проверить легальность решения задачи. Попробуйте загрузить следующую.'
        );
        continue;
      }

      if (attempt < maxAttempts - 1 && options?.excludeIds?.has(puzzleId)) {
        continue;
      }

      return {
        id: puzzleId,
        rating,
        plays,
        angle,
        themes,
        fen: built.fen,
        playerColor: built.playerColor,
        solutionUci,
        lastMove: built.lastMove,
      };
    } catch (err) {
      if (options?.signal?.aborted) {
        throw err;
      }
      if (err instanceof PuzzleFetchError) {
        lastError = err;
        if (err.kind === 'offline' || err.kind === 'server') {
          throw err;
        }
        continue;
      }
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw new PuzzleFetchError(
          'timeout',
          'Сервер Lichess слишком долго не отвечает. Проверьте интернет и попробуйте снова.'
        );
      }
      throw new PuzzleFetchError(
        'offline',
        'Не удалось связаться с Lichess. Проверьте подключение к интернету и попробуйте снова.'
      );
    } finally {
      window.clearTimeout(timeoutId);
      if (options?.signal) {
        options.signal.removeEventListener('abort', onExternalAbort);
      }
    }
  }

  throw (
    lastError ??
    new PuzzleFetchError(
      'server',
      'Не удалось загрузить задачу. Проверьте соединение и попробуйте снова.'
    )
  );
}

export function getPieceLabelRu(pieceType: string | undefined): string {
  switch (pieceType) {
    case 'k':
      return 'королём';
    case 'q':
      return 'ферзём';
    case 'r':
      return 'ладьёй';
    case 'b':
      return 'слоном';
    case 'n':
      return 'конём';
    case 'p':
      return 'пешкой';
    default:
      return 'фигурой';
  }
}

export { parseUci };
