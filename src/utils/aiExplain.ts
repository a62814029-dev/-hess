import type { EngineLine, PieceColor } from '../types/chess';

export interface ExplainPayload {
  mode: 'move' | 'coach' | 'lesson' | 'lesson_mistake' | 'review' | 'sacrifice';
  fen: string;
  fenAfter?: string;
  moveSan?: string;
  moveUci?: string;
  turnColor?: PieceColor;
  evalBefore?: string;
  evalAfter?: string;
  winProbBefore?: number;
  winProbAfter?: number;
  classification?: string;
  bestMoveSan?: string;
  bestLines?: EngineLine[];
  openingName?: string;
  lessonTitle?: string;
  lessonIdea?: string;
  expectedMoveSan?: string;
  sacrificeTitle?: string;
  question?: string;
}

const explanationCache = new Map<string, string>();

function makeCacheKey(payload: ExplainPayload): string {
  return [
    payload.mode,
    payload.fen,
    payload.moveSan || '',
    payload.expectedMoveSan || '',
    payload.classification || '',
    payload.sacrificeTitle || '',
    payload.question || '',
  ].join('|');
}

export async function requestChessExplanation(payload: ExplainPayload): Promise<string> {
  const key = makeCacheKey(payload);
  const cached = explanationCache.get(key);
  if (cached) return cached;

  const response = await fetch('/api/explain', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...payload,
      bestLines: payload.bestLines?.slice(0, 3).map((l) => ({
        rank: l.rank,
        moveSan: l.bestMoveSan,
        evalText: l.evalText,
        pvSan: l.pvSan.slice(0, 6),
      })),
    }),
  });

  const data = (await response.json().catch(() => ({}))) as { explanation?: string; error?: string };
  if (!response.ok || !data.explanation) {
    throw new Error(data.error || 'Не удалось получить объяснение хода.');
  }

  explanationCache.set(key, data.explanation);
  return data.explanation;
}
