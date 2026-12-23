import { Chess } from 'chess.js';
import type { EngineLine, PieceColor } from '../types/chess';

export interface ExplainPayload {
  mode:
    | 'move'
    | 'coach'
    | 'lesson'
    | 'lesson_mistake'
    | 'review'
    | 'sacrifice'
    | 'middlegame_idea'
    | 'middlegame_hint_q'
    | 'middlegame_hint_idea'
    | 'endgame_idea'
    | 'endgame_hint';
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
  topicId?: string;
  expectedMoveSan?: string;
  sacrificeTitle?: string;
  question?: string;
}

export interface GeminiExplanationResult {
  text: string;
  source: 'gemini' | 'cache' | 'fallback';
  model: string;
  notice?: string;
}

export interface GeminiDebugSnapshot {
  status: 'idle' | 'ok' | 'fallback' | 'error';
  statusCode: number | null;
  model: string;
  errorMessage: string;
  rawError: string;
  cacheSize: number;
  updatedAt: string;
  apiBaseUrl: string;
  explanationSource: 'idle' | 'gemini' | 'cache' | 'fallback';
}

const API_BASE = ((import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '')
  .trim()
  .replace(/\/+$/, '');
const EXPLAIN_ENDPOINT = `${API_BASE}/api/explain`;

function shouldAttemptSameOriginApi(): boolean {
  if (API_BASE) return true;
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname;
  return host === 'localhost' || host === '127.0.0.1' || host.endsWith('.run.app');
}

const CACHE_STORAGE_KEY = 'chess_trainer_gemini_cache_v1';
const MIN_REQUEST_INTERVAL_MS = 1500;
const REQUEST_TIMEOUT_MS = 15000;
const RETRY_429_DELAYS_MS = [5000, 9000];
const MAX_CACHE_ENTRIES = 120;

const PIECE_RU: Record<string, string> = {
  p: 'пешку',
  n: 'коня',
  b: 'слона',
  r: 'ладью',
  q: 'ферзя',
  k: 'короля',
};

const PIECE_VAL: Record<string, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

const memoryCache = new Map<string, string>();
let cacheHydrated = false;

function hydrateCache(): void {
  if (cacheHydrated) return;
  cacheHydrated = true;
  try {
    const raw = localStorage.getItem(CACHE_STORAGE_KEY);
    if (!raw) return;
    const entries = JSON.parse(raw) as Array<[string, string]>;
    if (Array.isArray(entries)) {
      for (const [k, v] of entries) {
        if (typeof k === 'string' && typeof v === 'string') {
          memoryCache.set(k, v);
        }
      }
    }
  } catch {
    // ignore storage read errors
  }
}

function saveCacheEntry(key: string, value: string): void {
  hydrateCache();
  if (memoryCache.has(key)) memoryCache.delete(key);
  memoryCache.set(key, value);
  while (memoryCache.size > MAX_CACHE_ENTRIES) {
    const oldest = memoryCache.keys().next().value;
    if (oldest !== undefined) memoryCache.delete(oldest);
    else break;
  }
  try {
    localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(Array.from(memoryCache.entries())));
  } catch {
    // ignore storage quota errors
  }
}

function makeCacheKey(payload: ExplainPayload): string {
  return [
    payload.mode,
    payload.fen,
    payload.moveSan || '',
    payload.expectedMoveSan || '',
    payload.bestMoveSan || '',
    'ru',
  ].join('|');
}

// ───────── Debug Store ─────────
let debugSnapshot: GeminiDebugSnapshot = {
  status: 'idle',
  statusCode: null,
  model: 'gemini-3.5-flash-lite',
  errorMessage: '—',
  rawError: '',
  cacheSize: 0,
  updatedAt: '',
  apiBaseUrl: API_BASE || '(не задан)',
  explanationSource: 'idle',
};

const debugListeners = new Set<(snap: GeminiDebugSnapshot) => void>();

function updateDebugSnapshot(patch: Partial<GeminiDebugSnapshot>): void {
  hydrateCache();
  debugSnapshot = {
    ...debugSnapshot,
    ...patch,
    cacheSize: memoryCache.size,
    updatedAt: new Date().toLocaleTimeString('ru-RU'),
  };
  for (const listener of debugListeners) {
    listener(debugSnapshot);
  }
}

export function getGeminiDebugSnapshot(): GeminiDebugSnapshot {
  hydrateCache();
  return { ...debugSnapshot, cacheSize: memoryCache.size };
}

export function subscribeGeminiDebug(cb: (snap: GeminiDebugSnapshot) => void): () => void {
  debugListeners.add(cb);
  cb(getGeminiDebugSnapshot());
  return () => {
    debugListeners.delete(cb);
  };
}

// ───────── Concurrency & Rate-Limit Queue ─────────
let requestQueue: Promise<unknown> = Promise.resolve();
let lastRequestFinishedAt = 0;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

async function runSerialized<T>(fn: () => Promise<T>): Promise<T> {
  const run = async (): Promise<T> => {
    const elapsed = Date.now() - lastRequestFinishedAt;
    if (lastRequestFinishedAt > 0 && elapsed < MIN_REQUEST_INTERVAL_MS) {
      await sleep(MIN_REQUEST_INTERVAL_MS - elapsed);
    }
    try {
      return await fn();
    } finally {
      lastRequestFinishedAt = Date.now();
    }
  };
  const next = requestQueue.then(run, run);
  requestQueue = next.catch(() => undefined);
  return next;
}

// ───────── Fallback Explanations (No Gemini Required) ─────────
function countMaterialDiff(fen: string): number {
  const board = fen.split(' ')[0] || '';
  let diff = 0;
  for (const ch of board) {
    const lower = ch.toLowerCase();
    const v = PIECE_VAL[lower];
    if (!v) continue;
    diff += ch === ch.toUpperCase() ? v : -v;
  }
  return diff;
}

function inspectTacticalContext(payload: ExplainPayload): {
  lostMaterialPiece: string | null;
  bestReplySan: string | null;
  missedMate: boolean;
  evalTrend: string;
} {
  let lostMaterialPiece: string | null = null;
  let bestReplySan: string | null = null;

  try {
    if (payload.fen && payload.fenAfter && payload.turnColor) {
      const beforeMat = countMaterialDiff(payload.fen);
      const afterMat = countMaterialDiff(payload.fenAfter);
      const afterChess = new Chess(payload.fenAfter);
      const pvFirst = payload.bestLines?.[0]?.pvSan?.[0];
      const oppCaptures = afterChess.moves({ verbose: true }).filter((m) => m.captured);
      if (oppCaptures.length > 0) {
        oppCaptures.sort((a, b) => (PIECE_VAL[b.captured!] ?? 0) - (PIECE_VAL[a.captured!] ?? 0));
        const topCap = oppCaptures[0];
        if (topCap && (PIECE_VAL[topCap.captured!] ?? 0) >= 3) {
          bestReplySan = pvFirst || topCap.san;
          lostMaterialPiece = PIECE_RU[topCap.captured!] || 'фигуру';
        }
      }
      if (!lostMaterialPiece) {
        const sign = payload.turnColor === 'w' ? 1 : -1;
        const moverMatChange = (afterMat - beforeMat) * sign;
        if (moverMatChange <= -3) {
          lostMaterialPiece = 'фигуру';
        }
      }
    }
  } catch {
    // ignore FEN parse errors
  }

  const beforeStr = payload.evalBefore || '';
  const afterStr = payload.evalAfter || '';
  const missedMate =
    (beforeStr.includes('M') && !afterStr.includes('M')) ||
    (afterStr.startsWith('-M') && payload.turnColor === 'w') ||
    (!afterStr.startsWith('-') && afterStr.includes('M') && payload.turnColor === 'b');

  const evalTrend =
    beforeStr && afterStr
      ? `Оценка Stockfish: ${beforeStr} → ${afterStr}.`
      : beforeStr
        ? `Оценка Stockfish: ${beforeStr}.`
        : '';

  return { lostMaterialPiece, bestReplySan, missedMate, evalTrend };
}

export function buildStockfishFallbackExplanation(payload: ExplainPayload): string {
  const best = payload.bestMoveSan || payload.expectedMoveSan || payload.bestLines?.[0]?.bestMoveSan;
  const pvLine = payload.bestLines?.[0]?.pvSan?.slice(0, 4).join(' ');
  const { lostMaterialPiece, bestReplySan, missedMate, evalTrend } = inspectTacticalContext(payload);

  // 1. Lesson guiding question templates (no AI)
  if (payload.mode === 'middlegame_hint_q') {
    if (payload.topicId === 'mg-plan') {
      return 'Посмотри на пешечную цепь и открытые линии: на каком фланге твоих фигур больше и куда направлена цепь пешек?';
    }
    if (payload.topicId === 'mg-tactics') {
      return 'Проверь в порядке: 1) шахи, 2) взятия, 3) двойные удары, связки и перегруженные фигуры соперника.';
    }
    if (payload.topicId === 'mg-attack') {
      return 'Кто из королей слабее прикрыт? Проверь, хватает ли фигур в зоне короля соперника и какую линию можно вскрыть.';
    }
    if (payload.topicId === 'mg-positional') {
      return 'Найди свою самую пассивную фигуру и слабое поле (форпост) в лагере соперника, куда нельзя прогнать фигуру пешкой.';
    }
    if (payload.topicId === 'mg-exchanges') {
      return 'Какая фигура соперника сейчас самая опасная или какой твой актив стоит сохранить? Оцени, кому выгоден размен.';
    }
    if (payload.topicId === 'mg-initiative') {
      return 'Как можно создать конкретную угрозу с темпом, не отдавая сопернику передышки и заставляя его защищаться?';
    }
    if (payload.topicId === 'mg-prophylaxis') {
      return 'Спроси себя: «Что хочет сделать соперник следующим ходом?» Какую его идею стоит заблокировать прямо сейчас?';
    }
    try {
      const chess = new Chess(payload.fen);
      const moves = chess.moves({ verbose: true });
      const hasChecks = moves.some((m) => m.san.includes('+'));
      const hasCaptures = moves.some((m) => m.captured);
      if (hasChecks && hasCaptures) {
        return 'Проверь форсированные ходы: в позиции есть шахи и взятия. Оцени безопасность королей и посмотри, какая фигура соперника плохо защищена.';
      }
      if (hasCaptures) {
        return 'Посмотри на пешечную структуру и незащищённые фигуры. Есть ли выгодное взятие или вскрытие линии?';
      }
    } catch {
      // fall through
    }
    return `Оцени позицию (${payload.lessonTitle || 'миттельшпиль'}): где самый уязвимый король, какая твоя фигура стоит пассивно и какие угрозы готовит соперник?`;
  }

  if (payload.mode === 'middlegame_hint_idea') {
    const topicTip: Record<string, string> = {
      'mg-plan': 'Определи план по структуре: вскрывай линию там, где есть перевес, или переведи ладьи/лёгкие фигуры к слабым пешкам.',
      'mg-tactics': 'Ищи форсированный тактический удар: связку, вилку, отвлечение защитника или промежуточный шах.',
      'mg-attack': 'Вскрывай линии к вражескому королю или устраняй ключевого защитника, подключая резервы с темпом.',
      'mg-positional': 'Укрепи форпост, поставь ладью на открытую линию или разменяй плохого слона без ослабления структуры.',
      'mg-exchanges': 'Разменивай активную фигуру соперника либо упрощай при материальном/позиционном перевесе; не меняй свои сильные фигуры зря.',
      'mg-initiative': 'Действуй с темпом: ход должен одновременно улучшать твою фигуру и создавать угрозу, на которую сопернику нужно отвечать.',
      'mg-prophylaxis': 'Упреди прорыв или тактику соперника одним точным профилактическим ходом, сохраняя контроль над ключевыми полями.',
    };
    const tailored = payload.topicId ? topicTip[payload.topicId] : '';
    if (tailored && payload.lessonIdea) {
      return `${tailored} (${payload.lessonIdea})`;
    }
    if (tailored) return tailored;
    if (payload.lessonIdea) {
      return `Ключевая идея: ${payload.lessonIdea} Поищи ход, который сразу улучшает самую слабую фигуру или создаёт конкретную угрозу.`;
    }
    return 'Идея позиции — усилить давление на уязвимое поле соперника, улучшить худшую фигуру и перехватить инициативу по открытым линиям.';
  }

  if (payload.mode === 'lesson') {
    return payload.lessonIdea
      ? `Идея хода ${payload.moveSan || ''}: ${payload.lessonIdea}`
      : `Ход ${payload.moveSan || ''} развивает фигуры, борется за центр и готовит безопасную позицию для короля.${best ? ` Оценка Stockfish: ${payload.evalBefore || '0.0'}.` : ''}`;
  }

  if (payload.mode === 'lesson_mistake') {
    return `Ход ${payload.moveSan || ''} отклоняется от плана урока. Надёжнее и сильнее сыграть ${payload.expectedMoveSan || best || 'по линии урока'}.`;
  }

  if (payload.mode === 'coach') {
    return `Лучший ход по Stockfish — ${best || 'из первой линии'} (${payload.evalBefore || '0.0'}). Он приносит максимальную активность фигур и точнее всего контролирует ключевые поля${pvLine ? ` (линия: ${pvLine})` : ''}.`;
  }

  if (payload.mode === 'endgame_idea') {
    return (
      payload.lessonIdea ||
      `Ключевая идея эндшпиля «${payload.lessonTitle || 'Эндшпиль'}» — активизировать короля, контролировать критические поля и вести план по принципу темы.`
    );
  }

  if (payload.mode === 'endgame_hint') {
    return (
      payload.lessonIdea ||
      'Сосредоточься на активности короля, ключевых полях перед пешкой и ограничении контригры соперника.'
    );
  }

  if (payload.mode === 'sacrifice') {
    return `${payload.question || 'Типичная жертва'} — оценка Stockfish: ${payload.evalBefore || '0.0'}. Отданный материал полностью компенсируется открытыми линиями и атакой на короля.`;
  }

  // 2. Move / Review / Middlegame evaluation fallback
  const loss =
    typeof payload.winProbBefore === 'number' && typeof payload.winProbAfter === 'number'
      ? Math.max(0, payload.winProbBefore - payload.winProbAfter)
      : 0;
  const lossText = loss >= 1 ? ` Потеря шанса на победу: ${loss.toFixed(1)}%.` : '';

  if (missedMate) {
    return `Тип ошибки: пропущен мат.${lossText} ${evalTrend}${best ? ` Лучший ход: ${best}.` : ''}`.replace(/\s+/g, ' ').trim();
  }

  if (lostMaterialPiece && loss >= 5) {
    return `Тип ошибки: потеряна фигура — ход ${payload.moveSan || ''} теряет ${lostMaterialPiece}${bestReplySan ? ` (ответ ${bestReplySan})` : ''}.${lossText} ${evalTrend}${best ? ` Лучший ход: ${best}.` : ''}`.replace(/\s+/g, ' ').trim();
  }

  if (loss > 10) {
    return `Тип ошибки: упущена тактика после ${payload.moveSan || ''}.${lossText} ${evalTrend}${best ? ` Лучший ход: ${best}${pvLine ? ` (${pvLine})` : ''}.` : ''}`.replace(/\s+/g, ' ').trim();
  }

  if (loss > 3) {
    return `Неточность после ${payload.moveSan || ''}.${lossText} ${evalTrend}${best ? ` Лучший ход: ${best}.` : ''}`.replace(/\s+/g, ' ').trim();
  }

  return `Сильный ход ${payload.moveSan || ''}${best && best !== payload.moveSan ? ` (лучший: ${best})` : ''}.${lossText} ${evalTrend}${pvLine ? ` Линия: ${pvLine}.` : ''}`.replace(/\s+/g, ' ').trim();
}

// ───────── Error Parsing & Main Call ─────────
function diagnoseClientError(
  status: number | null,
  bodyError?: string,
  rawErr?: unknown
): { statusCode: number; userMessage: string; rawError: string } {
  const rawMessage =
    bodyError ||
    (rawErr instanceof Error ? rawErr.message : String(rawErr ?? 'Network failure'));
  const lower = rawMessage.toLowerCase();

  if (status === 429 || lower.includes('лимит запросов') || lower.includes('quota') || lower.includes('429')) {
    return {
      statusCode: 429,
      userMessage: 'Лимит запросов Gemini исчерпан. Подожди минуту и повтори.',
      rawError: rawMessage,
    };
  }

  if (
    status === 401 ||
    status === 403 ||
    lower.includes('ключ gemini недействителен') ||
    lower.includes('api key not valid') ||
    lower.includes('401') ||
    lower.includes('403')
  ) {
    return {
      statusCode: status === 401 || status === 403 ? status : 403,
      userMessage: 'Ключ Gemini недействителен или не подключён.',
      rawError: rawMessage,
    };
  }

  if (status === 404 || lower.includes('модель gemini недоступна') || lower.includes('not found')) {
    return {
      statusCode: 404,
      userMessage: 'Модель Gemini недоступна.',
      rawError: rawMessage,
    };
  }

  if (
    status === 0 ||
    status === 504 ||
    lower.includes('abort') ||
    lower.includes('timeout') ||
    lower.includes('failed to fetch') ||
    lower.includes('network') ||
    lower.includes('соединения')
  ) {
    return {
      statusCode: status ?? 0,
      userMessage: 'Нет соединения, повтори.',
      rawError: rawMessage,
    };
  }

  return {
    statusCode: status ?? 502,
    userMessage: bodyError || 'Сервис Gemini временно недоступен.',
    rawError: rawMessage,
  };
}

async function fetchExplainOnce(payload: ExplainPayload): Promise<{
  ok: true;
  explanation: string;
  model: string;
} | {
  ok: false;
  statusCode: number;
  userMessage: string;
  model: string;
  rawError: string;
}> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(EXPLAIN_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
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

    const contentType = response.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return {
        ok: false,
        statusCode: response.status || 404,
        userMessage: 'Объяснение без ИИ',
        model: debugSnapshot.model,
        rawError: `Non-JSON response (${response.status} ${contentType})`,
      };
    }

    const data = (await response.json().catch(() => ({}))) as {
      explanation?: string;
      model?: string;
      error?: string;
      geminiDebug?: {
        statusCode?: number;
        model?: string;
        rawError?: string;
      };
    };

    if (!response.ok || !data.explanation) {
      const diag = diagnoseClientError(
        data.geminiDebug?.statusCode ?? response.status,
        data.error,
        data.geminiDebug?.rawError
      );
      return {
        ok: false,
        statusCode: diag.statusCode,
        userMessage: diag.userMessage,
        model: data.geminiDebug?.model || data.model || debugSnapshot.model,
        rawError: data.geminiDebug?.rawError || diag.rawError,
      };
    }

    return {
      ok: true,
      explanation: data.explanation,
      model: data.model || debugSnapshot.model,
    };
  } catch (err) {
    const diag = diagnoseClientError(0, undefined, err);
    return {
      ok: false,
      statusCode: diag.statusCode,
      userMessage: diag.userMessage,
      model: debugSnapshot.model,
      rawError: diag.rawError,
    };
  } finally {
    window.clearTimeout(timeoutId);
  }
}

/**
 * Single entry point for all Gemini explanation requests on the client.
 * - Checks Map + localStorage cache first
 * - Serializes requests (max 1 active) with >= 1.5s gap
 * - Retries 429 up to 2 times with 5s -> 9s backoff
 * - Updates DebugPanel diagnostics on every success/error
 * - Falls back cleanly to Stockfish-based Russian explanation when Gemini is unavailable
 */
export async function callGemini(payload: ExplainPayload): Promise<GeminiExplanationResult> {
  hydrateCache();
  const key = makeCacheKey(payload);
  const cached = memoryCache.get(key);
  if (cached) {
    updateDebugSnapshot({
      status: 'ok',
      statusCode: 200,
      errorMessage: 'Кэш',
      rawError: '',
      apiBaseUrl: API_BASE || (shouldAttemptSameOriginApi() ? '(тот же домен)' : '(не задан)'),
      explanationSource: 'cache',
    });
    return {
      text: cached,
      source: 'cache',
      model: debugSnapshot.model,
    };
  }

  // Static hosting without VITE_API_BASE_URL: immediately serve local Stockfish explanation
  if (!shouldAttemptSameOriginApi()) {
    updateDebugSnapshot({
      status: 'fallback',
      statusCode: null,
      errorMessage: 'VITE_API_BASE_URL не задан — использован Stockfish',
      rawError: '',
      apiBaseUrl: '(не задан)',
      explanationSource: 'fallback',
    });
    return {
      text: buildStockfishFallbackExplanation(payload),
      source: 'fallback',
      model: 'stockfish-local',
      notice: 'Объяснение без ИИ',
    };
  }

  return runSerialized(async () => {
    // Re-check cache after waiting in queue
    const queuedCached = memoryCache.get(key);
    if (queuedCached) {
      updateDebugSnapshot({
        status: 'ok',
        statusCode: 200,
        errorMessage: 'Кэш',
        rawError: '',
        apiBaseUrl: API_BASE || '(тот же домен)',
        explanationSource: 'cache',
      });
      return {
        text: queuedCached,
        source: 'cache',
        model: debugSnapshot.model,
      };
    }

    let lastFailure: {
      statusCode: number;
      userMessage: string;
      model: string;
      rawError: string;
    } | null = null;

    for (let attempt = 0; attempt <= RETRY_429_DELAYS_MS.length; attempt++) {
      const res = await fetchExplainOnce(payload);
      if (res.ok) {
        saveCacheEntry(key, res.explanation);
        updateDebugSnapshot({
          status: 'ok',
          statusCode: 200,
          model: res.model,
          errorMessage: 'ОК',
          rawError: '',
          apiBaseUrl: API_BASE || '(тот же домен)',
          explanationSource: 'gemini',
        });
        return {
          text: res.explanation,
          source: 'gemini',
          model: res.model,
        };
      }

      lastFailure = res;

      // Retry only on 429 (rate limit), up to 2 retries with 5-9s backoff
      if (res.statusCode === 429 && attempt < RETRY_429_DELAYS_MS.length) {
        updateDebugSnapshot({
          status: 'error',
          statusCode: 429,
          model: res.model,
          errorMessage: `${res.userMessage} (повтор ${attempt + 1}/2)`,
          rawError: res.rawError,
          apiBaseUrl: API_BASE || '(тот же домен)',
          explanationSource: 'fallback',
        });
        await sleep(RETRY_429_DELAYS_MS[attempt]);
        continue;
      }

      break;
    }

    const finalErr = lastFailure ?? {
      statusCode: 0,
      userMessage: 'Объяснение без ИИ',
      model: debugSnapshot.model,
      rawError: 'Unknown error',
    };

    const isQuietStaticFallback =
      finalErr.statusCode === 0 ||
      finalErr.statusCode === 404 ||
      finalErr.statusCode === 401 ||
      finalErr.statusCode === 403 ||
      finalErr.rawError.toLowerCase().includes('gemini_api_key') ||
      finalErr.rawError.toLowerCase().includes('failed to fetch') ||
      finalErr.rawError.toLowerCase().includes('non-json');

    updateDebugSnapshot({
      status: isQuietStaticFallback ? 'fallback' : 'error',
      statusCode: finalErr.statusCode,
      model: finalErr.model,
      errorMessage: isQuietStaticFallback ? 'Запасное (без ИИ)' : finalErr.userMessage,
      rawError: finalErr.rawError,
      apiBaseUrl: API_BASE || '(тот же домен)',
      explanationSource: 'fallback',
    });

    return {
      text: buildStockfishFallbackExplanation(payload),
      source: 'fallback',
      model: isQuietStaticFallback ? 'stockfish-local' : finalErr.model,
      notice: isQuietStaticFallback ? 'Объяснение без ИИ' : finalErr.userMessage,
    };
  });
}
