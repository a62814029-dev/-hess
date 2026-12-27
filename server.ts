import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { callGemini, isGeminiConfigured } from './server/gemini';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '1mb' }));

const ALLOWED_STATIC_ORIGINS = new Set(['https://a62814029-dev.github.io']);

function isAllowedCorsOrigin(origin: string | undefined): boolean {
  if (!origin) return false;
  if (ALLOWED_STATIC_ORIGINS.has(origin)) return true;
  try {
    const parsed = new URL(origin);
    return (
      (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
    );
  } catch {
    return false;
  }
}

app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (isAllowedCorsOrigin(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin!);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  }
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
});

// Enable cross-origin isolation when running top-level so multi-threaded Stockfish NNUE can use SharedArrayBuffer.
// Using "credentialless" keeps Google Fonts and Lichess API CORS requests working.
app.use((_req, res, next) => {
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
  next();
});

// Serve full NNUE Stockfish 19 builds directly from node_modules/stockfish/bin (avoids 190MB Vite copy bloat)
const stockfishBinDir = path.resolve(__dirname, 'node_modules', 'stockfish', 'bin');
if (fs.existsSync(stockfishBinDir)) {
  app.use(
    '/stockfish',
    express.static(stockfishBinDir, {
      maxAge: '7d',
      immutable: true,
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('.wasm')) {
          res.setHeader('Content-Type', 'application/wasm');
        } else if (filePath.endsWith('.js')) {
          res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        }
        res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      },
    })
  );
}

const PORT = Number(process.env.PORT) || 3000;

interface ExplainRequestBody {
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
  turnColor?: 'w' | 'b';
  evalBefore?: string;
  evalAfter?: string;
  winProbBefore?: number;
  winProbAfter?: number;
  classification?: string;
  bestMoveSan?: string;
  bestLines?: Array<{
    rank: number;
    moveSan: string;
    evalText: string;
    pvSan: string[];
  }>;
  openingName?: string;
  lessonTitle?: string;
  lessonIdea?: string;
  expectedMoveSan?: string;
  sacrificeTitle?: string;
  question?: string;
}

const SYSTEM_INSTRUCTION = `Ты — опытный, дружелюбный шахматный тренер. Пиши только на простом и понятном русском языке.
СТРОГИЕ ПРАВИЛА:
1. Никогда не выдумывай ходы, которых нет в переданных данных (FEN, сделанный ход, лучшие линии Stockfish, ожидаемый ход урока).
2. Опирайся исключительно на переданную оценку Stockfish, разницу шанса на победу и лучшие линии движка.
3. Используй русские названия фигур (конь, слон, ладья, ферзь, король, пешка) и стандартную нотацию ходов из переданных данных.
4. Отвечай коротко и по делу: не длиннее 3–4 чётких предложений без лишней воды, без markdown-заголовков, без звёздочек для оформления, без эмодзи.`;

function buildPrompt(body: ExplainRequestBody): string {
  const linesText =
    body.bestLines && body.bestLines.length > 0
      ? body.bestLines
          .map(
            (l) =>
              `${l.rank}) ${l.moveSan} (оценка ${l.evalText})${
                l.pvSan.length > 0 ? `, линия: ${l.pvSan.slice(0, 5).join(' ')}` : ''
              }`
          )
          .join('\n')
      : 'не переданы';

  const sideText = body.turnColor === 'b' ? 'чёрные' : 'белые';
  const baseContext = [
    `FEN позиции: ${body.fen}`,
    body.fenAfter ? `FEN после хода: ${body.fenAfter}` : '',
    `Сторона: ${sideText}`,
    body.openingName ? `Дебют: ${body.openingName}` : '',
    body.moveSan ? `Сделанный ход: ${body.moveSan}` : '',
    body.classification ? `Оценка категории хода: ${body.classification}` : '',
    body.evalBefore ? `Оценка Stockfish до хода (с точки зрения белых): ${body.evalBefore}` : '',
    body.evalAfter ? `Оценка Stockfish после хода (с точки зрения белых): ${body.evalAfter}` : '',
    typeof body.winProbBefore === 'number' && typeof body.winProbAfter === 'number'
      ? `Шанс на победу игрока: до ${body.winProbBefore.toFixed(1)}%, после ${body.winProbAfter.toFixed(1)}%`
      : '',
    body.bestMoveSan ? `Лучший ход по Stockfish: ${body.bestMoveSan}` : '',
    `Лучшие линии Stockfish:\n${linesText}`,
  ]
    .filter(Boolean)
    .join('\n');

  switch (body.mode) {
    case 'coach':
      return `Режим «Подсказки».\n${baseContext}\n\nОбъясни простыми словами, почему лучший ход ${body.bestMoveSan || '(из первой линии)'} сильнее остальных, какие конкретные угрозы или позиционные плюсы он создаёт (центр, развитие, безопасность короля, тактика).`;
    case 'lesson':
      return `Режим «Учёба», урок: «${body.lessonTitle || 'Дебют'}».\n${baseContext}\n${body.lessonIdea ? `Подсказка к теме: ${body.lessonIdea}` : ''}\n\nОбъясни ученику простыми словами главную идею хода ${body.moveSan} в этом дебюте (контроль центра, развитие фигур, безопасность короля или план игры).`;
    case 'lesson_mistake':
      return `Режим «Учёба», ученик ошибся в уроке «${body.lessonTitle || 'Дебют'}».\n${baseContext}\nПравильный ход урока: ${body.expectedMoveSan || body.bestMoveSan}.\n\nОбъясни спокойно и понятно, почему ход ${body.moveSan} хуже, и чем лучше ход ${body.expectedMoveSan || body.bestMoveSan}. Не ругай ученика, поддержи его попробовать снова.`;
    case 'middlegame_hint_q':
      return `Урок миттельшпиля «${body.lessonTitle || 'Оценка позиции'}». Первый уровень подсказки.\n${baseContext}\n${body.lessonIdea ? `Фокус темы: ${body.lessonIdea}` : ''}\n\nСформулируй 1–2 коротких наводящих вопроса, которые помогут ученику самостоятельно оценить позицию (безопасность короля, слабости, активные фигуры или угрозы) и заметить правильное направление. СТРОГО ЗАПРЕЩЕНО называть сам ход или клетки хода!`;
    case 'middlegame_hint_idea':
      return `Урок миттельшпиля «${body.lessonTitle || 'Оценка позиции'}». Второй уровень подсказки.\n${baseContext}\n${body.lessonIdea ? `Фокус темы: ${body.lessonIdea}` : ''}\n\nОбъясни главную идею позиции и план для стороны, чей сейчас ход (какую фигуру улучшить, куда нацелиться или какую проблему решить). СТРОГО ЗАПРЕЩЕНО называть точный ход или координаты!`;
    case 'middlegame_idea':
      return `Урок миттельшпиля «${body.lessonTitle || 'Оценка позиции'}».\n${baseContext}\nХод мастера в партии: ${body.expectedMoveSan || body.bestMoveSan || body.moveSan}.\n${body.lessonIdea ? `Тема урока: ${body.lessonIdea}` : ''}\n\nПростыми словами объясни оценку позиции (материал, короли, активность фигур, пешечные слабости) и идею сильнейшего решения ${body.bestMoveSan || body.expectedMoveSan || ''}. Если ученик сыграл ${body.moveSan} и это слабее (категория «${body.classification || ''}»), кратко объясни, в чём разница.`;
    case 'endgame_idea':
      return `Урок эндшпиля «${body.lessonTitle || 'Эндшпиль'}».\n${baseContext}\n${body.lessonIdea ? `Идея шага: ${body.lessonIdea}` : ''}\n\nОбъясни ученику простыми словами суть этой эндшпильной позиции и главный принцип плана (оппозиция, оттеснение короля, правило квадрата, мостик, отрезание или блокада). 2–3 коротких ясных предложения.`;
    case 'endgame_hint':
      return `Урок эндшпиля «${body.lessonTitle || 'Практика'}». Первый уровень подсказки (идея без показа хода).\n${baseContext}\n${body.lessonIdea ? `Подсказка к позиции: ${body.lessonIdea}` : ''}\n\nОбъясни направление плана и принцип эндшпиля в текущей позиции (какую фигуру активизировать, куда вести короля или как удержать позицию). СТРОГО ЗАПРЕЩЕНО называть конкретный ход или координаты клеток!`;
    case 'review':
      return `Режим «Разбор партии».\n${baseContext}\n\nОбъясни, почему ход ${body.moveSan} получил оценку «${body.classification}». Если это ошибка, неточность, упущенная победа или зевок — объясни, какую возможность упустил игрок или что допустил, и почему сильнее было сыграть ${body.bestMoveSan || 'по первой линии'}.`;
    case 'sacrifice':
      return `Режим «Обучение жертвам», пример: «${body.sacrificeTitle || 'Типовая жертва'}».\n${baseContext}\n${body.question ? `Вопрос: ${body.question}` : ''}\n\nКратко объясни, что именно отдаётся, какую компенсацию получает сторона (темпы, открытые линии, атака на короля, развитие) и почему эта жертва выгодна согласно оценке движка.`;
    case 'move':
    default:
      return `Объяснение хода в партии.\n${baseContext}\n\nКоротко объясни качество хода ${body.moveSan} («${body.classification}») и его идею. Если ход неточный или ошибочный, назови лучший ход ${body.bestMoveSan || 'из данных'} и в чём его преимущество.`;
  }
}

app.post('/api/explain', async (req: Request, res: Response) => {
  const body = req.body as ExplainRequestBody | undefined;
  if (!body || typeof body.fen !== 'string' || body.fen.trim().length < 10 || body.fen.length > 120) {
    res.status(400).json({ error: 'Некорректные данные позиции (FEN).' });
    return;
  }

  const result = await callGemini({
    systemInstruction: SYSTEM_INSTRUCTION,
    prompt: buildPrompt(body),
  });

  if (result.ok === false) {
    res.status(result.statusCode || 502).json({
      error: result.userMessage,
      geminiDebug: {
        statusCode: result.statusCode,
        category: result.category,
        model: result.model,
        rawError: result.rawError,
      },
    });
    return;
  }

  res.json({
    explanation: result.text,
    model: result.model,
    usedFallbackModel: result.usedFallbackModel,
  });
});

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true, geminiConfigured: isGeminiConfigured() });
});

async function startServer() {
  const distDir = path.resolve(__dirname, 'dist');
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(distDir);

  if (isProd) {
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Chess trainer server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
