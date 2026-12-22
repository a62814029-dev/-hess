import { GoogleGenAI } from '@google/genai';

export const PRIMARY_GEMINI_MODEL = 'gemini-3.5-flash-lite';
export const FALLBACK_GEMINI_MODEL = 'gemini-helium';

export type GeminiErrorCategory =
  | 'rate_limit'
  | 'auth'
  | 'model_not_found'
  | 'network'
  | 'empty'
  | 'unknown';

export interface GeminiCallSuccess {
  ok: true;
  text: string;
  model: string;
  usedFallbackModel: boolean;
}

export interface GeminiCallFailure {
  ok: false;
  statusCode: number;
  category: GeminiErrorCategory;
  model: string;
  userMessage: string;
  rawError: string;
}

export type GeminiCallResult = GeminiCallSuccess | GeminiCallFailure;

function createGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

export function isGeminiConfigured(): boolean {
  const apiKey = process.env.GEMINI_API_KEY;
  return Boolean(apiKey && apiKey !== 'MY_GEMINI_API_KEY');
}

function classifyGeminiError(err: unknown, model: string): GeminiCallFailure {
  const errObj = err as { status?: number; code?: string | number; message?: string } | undefined;
  const rawMessage = err instanceof Error ? err.message : String(err ?? 'Unknown Gemini error');
  const lower = rawMessage.toLowerCase();
  const numericStatus =
    typeof errObj?.status === 'number'
      ? errObj.status
      : /\b429\b/.test(rawMessage)
        ? 429
        : /\b404\b/.test(rawMessage)
          ? 404
          : /\b403\b/.test(rawMessage)
            ? 403
            : /\b401\b/.test(rawMessage)
              ? 401
              : /\b400\b/.test(rawMessage)
                ? 400
                : 502;

  if (
    numericStatus === 429 ||
    lower.includes('quota') ||
    lower.includes('rate limit') ||
    lower.includes('resource_exhausted')
  ) {
    return {
      ok: false,
      statusCode: 429,
      category: 'rate_limit',
      model,
      userMessage: 'Лимит запросов Gemini исчерпан. Подожди минуту и повтори.',
      rawError: rawMessage,
    };
  }

  if (
    numericStatus === 401 ||
    numericStatus === 403 ||
    lower.includes('api key not valid') ||
    lower.includes('api_key_invalid') ||
    lower.includes('permission_denied') ||
    lower.includes('unauthorized') ||
    lower.includes('unauthenticated')
  ) {
    return {
      ok: false,
      statusCode: numericStatus === 401 || numericStatus === 403 ? numericStatus : 403,
      category: 'auth',
      model,
      userMessage: 'Ключ Gemini недействителен или не подключён.',
      rawError: rawMessage,
    };
  }

  if (
    numericStatus === 404 ||
    lower.includes('not found') ||
    lower.includes('not_found') ||
    lower.includes('model_not_found') ||
    lower.includes('is not supported')
  ) {
    return {
      ok: false,
      statusCode: 404,
      category: 'model_not_found',
      model,
      userMessage: 'Модель Gemini недоступна.',
      rawError: rawMessage,
    };
  }

  if (
    lower.includes('fetch failed') ||
    lower.includes('timeout') ||
    lower.includes('timed out') ||
    lower.includes('econn') ||
    lower.includes('enotfound') ||
    lower.includes('etimedout') ||
    lower.includes('network') ||
    lower.includes('abort')
  ) {
    return {
      ok: false,
      statusCode: 504,
      category: 'network',
      model,
      userMessage: 'Нет соединения, повтори.',
      rawError: rawMessage,
    };
  }

  return {
    ok: false,
    statusCode: numericStatus,
    category: 'unknown',
    model,
    userMessage: 'Не удалось получить ответ от Gemini.',
    rawError: rawMessage,
  };
}

async function invokeModel(
  ai: GoogleGenAI,
  model: string,
  systemInstruction: string,
  prompt: string
): Promise<string> {
  const interaction = await ai.interactions.create({
    model,
    system_instruction: systemInstruction,
    input: prompt,
    generation_config: {
      thinking_level: 'minimal',
      max_output_tokens: 320,
    },
    store: false,
  });

  const text = interaction.output_text?.trim();
  if (!text) {
    throw new Error('Empty output_text returned from Gemini');
  }
  return text;
}

/**
 * Single server-side Gemini call entry point.
 * Handles model fallback (404 / quota fallback) and structured error classification.
 */
export async function callGemini(params: {
  systemInstruction: string;
  prompt: string;
}): Promise<GeminiCallResult> {
  const ai = createGeminiClient();
  if (!ai) {
    return {
      ok: false,
      statusCode: 401,
      category: 'auth',
      model: PRIMARY_GEMINI_MODEL,
      userMessage: 'Ключ Gemini недействителен или не подключён.',
      rawError: 'GEMINI_API_KEY is missing or placeholder',
    };
  }

  try {
    const text = await invokeModel(ai, PRIMARY_GEMINI_MODEL, params.systemInstruction, params.prompt);
    return {
      ok: true,
      text,
      model: PRIMARY_GEMINI_MODEL,
      usedFallbackModel: false,
    };
  } catch (primaryErr) {
    const primaryFailure = classifyGeminiError(primaryErr, PRIMARY_GEMINI_MODEL);
    console.error(`[Gemini] ${PRIMARY_GEMINI_MODEL} failed (${primaryFailure.statusCode}):`, primaryFailure.rawError);

    // If primary model returned 404 (not found) or 429 (quota exhausted on primary), try fallback model once
    if (
      primaryFailure.category === 'model_not_found' ||
      primaryFailure.category === 'rate_limit'
    ) {
      try {
        const text = await invokeModel(
          ai,
          FALLBACK_GEMINI_MODEL,
          params.systemInstruction,
          params.prompt
        );
        return {
          ok: true,
          text,
          model: FALLBACK_GEMINI_MODEL,
          usedFallbackModel: true,
        };
      } catch (fallbackErr) {
        const fallbackFailure = classifyGeminiError(fallbackErr, FALLBACK_GEMINI_MODEL);
        console.error(
          `[Gemini] fallback ${FALLBACK_GEMINI_MODEL} failed (${fallbackFailure.statusCode}):`,
          fallbackFailure.rawError
        );
        // Preserve 404 user message if both failed due to 404, otherwise return fallback classification
        return fallbackFailure;
      }
    }

    return primaryFailure;
  }
}
