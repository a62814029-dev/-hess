import { Chess } from 'chess.js';
import type { AnalyzedMove, PieceColor } from '../types/chess';

export interface SavedMistake {
  id: string;
  fenKey: string;
  fen: string;
  playerColor: PieceColor;
  myMoveUci: string;
  myMoveSan: string;
  bestMoveUci: string;
  bestMoveSan: string;
  classification: 'mistake' | 'blunder';
  moveNumber: number;
  sourceTitle?: string;
  createdAt: string;
  /** Unique local YYYY-MM-DD dates on which the user solved this position correctly. */
  solvedDates: string[];
}

const MY_MISTAKES_KEY = 'knightly_my_mistakes_v1';

export function getLocalDateKey(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function normalizeFenKey(fen: string): string {
  const parts = fen.trim().split(/\s+/);
  return parts.slice(0, 4).join(' ');
}

function isValidMistakeRecord(raw: unknown): raw is SavedMistake {
  if (!raw || typeof raw !== 'object') return false;
  const r = raw as Partial<SavedMistake>;
  return (
    typeof r.id === 'string' &&
    typeof r.fenKey === 'string' &&
    typeof r.fen === 'string' &&
    (r.playerColor === 'w' || r.playerColor === 'b') &&
    typeof r.myMoveUci === 'string' &&
    typeof r.myMoveSan === 'string' &&
    typeof r.bestMoveUci === 'string' &&
    r.bestMoveUci.length >= 4 &&
    typeof r.bestMoveSan === 'string' &&
    (r.classification === 'mistake' || r.classification === 'blunder') &&
    typeof r.moveNumber === 'number' &&
    typeof r.createdAt === 'string' &&
    Array.isArray(r.solvedDates)
  );
}

function sanitizeSolvedDates(dates: unknown): string[] {
  if (!Array.isArray(dates)) return [];
  const unique = new Set<string>();
  for (const item of dates) {
    if (typeof item === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item)) {
      unique.add(item);
    }
  }
  return Array.from(unique).sort();
}

export function loadMyMistakes(): SavedMistake[] {
  try {
    const raw = localStorage.getItem(MY_MISTAKES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    const out: SavedMistake[] = [];
    for (const item of parsed) {
      if (!isValidMistakeRecord(item)) continue;
      const fenKey = normalizeFenKey(item.fen);
      if (seen.has(fenKey)) continue;
      const solvedDates = sanitizeSolvedDates(item.solvedDates);
      if (solvedDates.length >= 2) continue;
      seen.add(fenKey);
      out.push({
        ...item,
        fenKey,
        solvedDates,
      });
    }
    return out;
  } catch {
    return [];
  }
}

export function saveMyMistakes(list: SavedMistake[]): void {
  try {
    localStorage.setItem(MY_MISTAKES_KEY, JSON.stringify(list));
  } catch {
    // ignore storage quota errors
  }
}

function validateBestMove(fen: string, bestMoveUci: string, bestMoveSan?: string): string | null {
  if (!bestMoveUci || bestMoveUci.length < 4) return null;
  const from = bestMoveUci.slice(0, 2);
  const to = bestMoveUci.slice(2, 4);
  const promotion = bestMoveUci.length > 4 ? bestMoveUci[4] : undefined;
  try {
    const g = new Chess(fen);
    const mv = g.move({ from, to, promotion });
    if (!mv) return null;
    return bestMoveSan?.trim() || mv.san;
  } catch {
    return null;
  }
}

export function recordMistakesFromMoves(
  moves: AnalyzedMove[],
  playerColor: PieceColor,
  sourceTitle?: string
): { list: SavedMistake[]; addedCount: number } {
  const existing = loadMyMistakes();
  const seenKeys = new Set(existing.map((m) => m.fenKey));
  const newlyAdded: SavedMistake[] = [];

  for (const m of moves) {
    if (m.color !== playerColor) continue;
    if (m.classification !== 'mistake' && m.classification !== 'blunder') continue;
    if (m.isEvaluating) continue;
    if (!m.bestMoveUci || m.bestMoveUci.length < 4) continue;
    if (m.bestMoveUci.toLowerCase() === m.uci.toLowerCase()) continue;

    const fenKey = normalizeFenKey(m.fenBefore);
    if (seenKeys.has(fenKey)) continue;

    const bestSan = validateBestMove(m.fenBefore, m.bestMoveUci, m.bestMoveSan);
    if (!bestSan) continue;

    seenKeys.add(fenKey);
    newlyAdded.push({
      id: `${Date.now()}_${newlyAdded.length}_${Math.random().toString(36).slice(2, 7)}`,
      fenKey,
      fen: m.fenBefore,
      playerColor: m.color,
      myMoveUci: m.uci.toLowerCase(),
      myMoveSan: m.san,
      bestMoveUci: m.bestMoveUci.toLowerCase(),
      bestMoveSan: bestSan,
      classification: m.classification,
      moveNumber: m.moveNumber,
      sourceTitle: sourceTitle?.trim() || m.openingName || undefined,
      createdAt: new Date().toISOString(),
      solvedDates: [],
    });
  }

  if (newlyAdded.length === 0) {
    return { list: existing, addedCount: 0 };
  }

  const next = [...newlyAdded, ...existing];
  saveMyMistakes(next);
  return { list: next, addedCount: newlyAdded.length };
}

export function recordMistakeSolved(
  id: string,
  dateKey: string = getLocalDateKey()
): { list: SavedMistake[]; removed: boolean; solvedDays: number } {
  const existing = loadMyMistakes();
  let removed = false;
  let solvedDays = 0;

  const next: SavedMistake[] = [];
  for (const item of existing) {
    if (item.id !== id) {
      next.push(item);
      continue;
    }
    const updatedDates = sanitizeSolvedDates([...item.solvedDates, dateKey]);
    solvedDays = updatedDates.length;
    if (updatedDates.length >= 2) {
      removed = true;
      continue;
    }
    next.push({
      ...item,
      solvedDates: updatedDates,
    });
  }

  saveMyMistakes(next);
  return { list: next, removed, solvedDays };
}

export function removeMyMistake(id: string): SavedMistake[] {
  const next = loadMyMistakes().filter((item) => item.id !== id);
  saveMyMistakes(next);
  return next;
}
