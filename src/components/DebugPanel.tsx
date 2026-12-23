import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { type EngineDebugSnapshot, stockfishEngine } from '../engine/stockfishService';
import {
  type AnalysisDebugSnapshot,
  analysisEngine,
} from '../engine/analysisEngine';
import { type HintDebugSnapshot, hintEngine } from '../engine/hintEngine';
import {
  type AssetLoadMetrics,
  getAssetMetrics,
  subscribeAssetMetrics,
} from '../engine/stockfishAssetCache';
import { getReportedBoardSize, subscribeBoardSize } from '../hooks/useBoardSize';
import { getVisualViewportHeight } from '../hooks/useIsMobileViewport';
import {
  type GeminiDebugSnapshot,
  getGeminiDebugSnapshot,
  subscribeGeminiDebug,
} from '../utils/aiExplain';

const PHASE_RU: Record<EngineDebugSnapshot['phase'], string> = {
  opening: 'дебют',
  middlegame: 'миттельшпиль',
  endgame: 'эндшпиль',
};

const SOURCE_RU: Record<EngineDebugSnapshot['source'], string> = {
  forced: 'Единственный ход',
  book: 'Книга',
  cloud: 'Облако',
  tablebase: 'Таблица',
  stockfish: 'Движок',
  ponderhit: 'Ponderhit',
  idle: '—',
};

const EVAL_SOURCE_RU: Record<AnalysisDebugSnapshot['evalSource'], string> = {
  cache: 'кэш',
  hint: 'подсказка',
  book: 'книга',
  forced: 'единств. ход',
  mate: 'мат',
  tablebase: 'Syzygy',
  fast: 'быстрый',
  deep: 'глубокий',
  idle: '—',
};

export const DebugPanel: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [snap, setSnap] = useState<EngineDebugSnapshot>(() => stockfishEngine.getDebugSnapshot());
  const [evalSnap, setEvalSnap] = useState<AnalysisDebugSnapshot>(() =>
    analysisEngine.getDebugSnapshot()
  );
  const [hintSnap, setHintSnap] = useState<HintDebugSnapshot>(() => hintEngine.getDebugSnapshot());
  const [assetSnap, setAssetSnap] = useState<AssetLoadMetrics>(() => getAssetMetrics());
  const [boardSize, setBoardSize] = useState<number>(() => getReportedBoardSize());
  const [geminiSnap, setGeminiSnap] = useState<GeminiDebugSnapshot>(() => getGeminiDebugSnapshot());
  const [assetStatuses, setAssetStatuses] = useState<Record<string, string | number>>({});
  const [viewportMetrics, setViewportMetrics] = useState(() => ({
    scrollY: typeof window !== 'undefined' ? Math.round(window.scrollY) : 0,
    vvHeight: getVisualViewportHeight(),
  }));

  useEffect(() => {
    if (!open) return;
    const urls = [
      './manifest.json',
      './favicon-32.png',
      './icons/icon-192.png',
      './icons/icon-512.png',
      './icons/icon-maskable-512.png',
      './icons/apple-touch-icon.png',
    ];
    for (const url of urls) {
      fetch(url, { method: 'HEAD' })
        .then((res) => {
          setAssetStatuses((prev) => ({ ...prev, [url]: res.status }));
        })
        .catch(() => {
          setAssetStatuses((prev) => ({ ...prev, [url]: 'ERR' }));
        });
    }
  }, [open]);

  useEffect(() => {
    const unsubBot = stockfishEngine.subscribeDebug(setSnap);
    const unsubEval = analysisEngine.subscribeDebug(setEvalSnap);
    const unsubHint = hintEngine.subscribeDebug(setHintSnap);
    const unsubAsset = subscribeAssetMetrics(setAssetSnap);
    const unsubBoard = subscribeBoardSize(setBoardSize);
    const unsubGemini = subscribeGeminiDebug(setGeminiSnap);
    return () => {
      unsubBot();
      unsubEval();
      unsubHint();
      unsubAsset();
      unsubBoard();
      unsubGemini();
    };
  }, []);

  useEffect(() => {
    const syncViewport = () => {
      const nextScrollY = Math.round(window.scrollY);
      const nextVv = getVisualViewportHeight();
      setViewportMetrics((prev) =>
        prev.scrollY === nextScrollY && prev.vvHeight === nextVv
          ? prev
          : { scrollY: nextScrollY, vvHeight: nextVv }
      );
    };
    syncViewport();
    window.addEventListener('scroll', syncViewport, { passive: true });
    window.addEventListener('resize', syncViewport);
    window.addEventListener('orientationchange', syncViewport);
    const vv = window.visualViewport;
    vv?.addEventListener('resize', syncViewport);
    vv?.addEventListener('scroll', syncViewport);

    const onToggleCustom = () => setOpen((v) => !v);
    window.addEventListener('toggle-chess-debug', onToggleCustom);

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'd' || e.key === 'D' || e.key === 'в' || e.key === 'В') {
        e.preventDefault();
        setOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('scroll', syncViewport);
      window.removeEventListener('resize', syncViewport);
      window.removeEventListener('orientationchange', syncViewport);
      vv?.removeEventListener('resize', syncViewport);
      vv?.removeEventListener('scroll', syncViewport);
      window.removeEventListener('toggle-chess-debug', onToggleCustom);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  if (!open) return null;

  const engineLoadMs =
    hintSnap.engineLoadMs ?? evalSnap.engineLoadMs ?? snap.engineLoadMs ?? assetSnap.lastEngineLoadMs;

  const nnueText = assetSnap.nnueDownloading
    ? `скачивание ${assetSnap.nnueProgressPct}%`
    : assetSnap.nnueLoadMs !== null
    ? `${assetSnap.nnueLoadMs} мс (${assetSnap.nnueSource === 'cache' ? 'кэш' : 'сеть'})`
    : '—';

  return (
    <div
      role="region"
      aria-label="Отладка движка"
      className="fixed bottom-[calc(62px+env(safe-area-inset-bottom))] lg:bottom-3 left-2 right-2 lg:left-[212px] lg:right-auto lg:w-[330px] max-h-[65dvh] overflow-y-auto z-50 rounded-[6px] bg-[#262421] border border-[#3C3A37] shadow-[0_6px_24px_rgba(0,0,0,0.45)] text-[#FFFFFF] p-3 font-mono text-[11px] leading-snug"
    >
      <div className="flex items-center justify-between pb-1.5 mb-1.5 border-b border-[#3C3A37]">
        <span className="font-semibold text-[#FFFFFF] uppercase tracking-wider text-[10px]">
          Отладка (D)
        </span>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="text-[#BABABA] hover:text-[#FFFFFF] cursor-pointer"
          aria-label="Закрыть панель отладки"
        >
          <X className="w-3.5 h-3.5" strokeWidth={1.75} />
        </button>
      </div>

      <dl className="grid grid-cols-[118px_1fr] gap-y-1 gap-x-2 tabular-nums">
        <dt className="text-[#BABABA]">Бот-движок</dt>
        <dd className="truncate">{snap.loading ? 'Загрузка…' : snap.engineLabel}</dd>

        <dt className="text-[#BABABA]">Потоки / Hash</dt>
        <dd>
          {snap.threads} / {snap.hashMb} МБ
        </dd>

        <dt className="text-[#BABABA]">Источник</dt>
        <dd className="text-[#81B64C] font-semibold">{SOURCE_RU[snap.source]}</dd>

        <dt className="text-[#BABABA]">Детали</dt>
        <dd className="truncate">{snap.sourceDetail}</dd>

        <dt className="text-[#BABABA]">Стадия / фигур</dt>
        <dd>
          {PHASE_RU[snap.phase]} / {snap.pieces}
        </dd>

        <dt className="text-[#BABABA]">Глубина / NPS</dt>
        <dd>
          {snap.depth > 0 ? snap.depth : '—'} / {snap.nps > 0 ? snap.nps.toLocaleString('ru-RU') : '—'}
        </dd>

        <dt className="text-[#BABABA]">Ход / время</dt>
        <dd className="truncate">
          {snap.lastMoveUci} · {snap.lastEvalText} ({snap.timeMs > 0 ? `${snap.timeMs} мс` : '—'})
        </dd>

        <dt className="text-[#BABABA] pt-1 border-t border-[#3C3A37]">Загрузка движка</dt>
        <dd className="truncate pt-1 border-t border-[#3C3A37]">
          {engineLoadMs !== null ? `${engineLoadMs} мс` : '—'}
        </dd>

        <dt className="text-[#BABABA]">Загрузка NNUE</dt>
        <dd className="truncate">{nnueText}</dd>

        <dt className="text-[#BABABA]">Первая подсказка</dt>
        <dd className="truncate text-[#81B64C] font-semibold">
          {hintSnap.firstHintMs !== null ? `${hintSnap.firstHintMs} мс` : '—'}
        </dd>

        <dt className="text-[#BABABA]">Подсказки Worker</dt>
        <dd className="truncate">
          {hintSnap.loading ? `Загрузка ${hintSnap.loadProgressPct}%` : hintSnap.engineLabel}
        </dd>

        <dt className="text-[#BABABA] pt-1 border-t border-[#3C3A37]">Последний ход</dt>
        <dd className="truncate pt-1 border-t border-[#3C3A37]">
          {evalSnap.lastMoveFrom && evalSnap.lastMoveTo
            ? `${evalSnap.lastMoveFrom} -> ${evalSnap.lastMoveTo}`
            : '—'}
        </dd>

        <dt className="text-[#BABABA]">Оценка хода</dt>
        <dd className="truncate">
          {evalSnap.evalSource === 'idle'
            ? '—'
            : `${evalSnap.evalDepth} / ${evalSnap.evalTimeMs} мс / ${EVAL_SOURCE_RU[evalSnap.evalSource]}`}
        </dd>

        <dt className="text-[#BABABA]">Анализатор</dt>
        <dd className="truncate">
          {evalSnap.loading ? 'Загрузка…' : evalSnap.engineLabel} (кэш: {evalSnap.cacheSize})
        </dd>

        <dt className="text-[#BABABA] pt-1 border-t border-[#3C3A37]">API адрес</dt>
        <dd className="truncate pt-1 border-t border-[#3C3A37]" title={geminiSnap.apiBaseUrl}>
          {geminiSnap.apiBaseUrl}
        </dd>

        <dt className="text-[#BABABA]">Источник объясн.</dt>
        <dd
          className={`font-semibold ${
            geminiSnap.explanationSource === 'gemini' || geminiSnap.explanationSource === 'cache'
              ? 'text-[#81B64C]'
              : 'text-[#BABABA]'
          }`}
        >
          {geminiSnap.explanationSource === 'gemini'
            ? 'Gemini'
            : geminiSnap.explanationSource === 'cache'
              ? 'Кэш (Gemini)'
              : geminiSnap.explanationSource === 'fallback'
                ? 'Запасное (без ИИ)'
                : '—'}
        </dd>

        <dt className="text-[#BABABA]">Gemini модель</dt>
        <dd className="truncate">
          {geminiSnap.model} (кэш: {geminiSnap.cacheSize})
        </dd>

        <dt className="text-[#BABABA]">Gemini статус</dt>
        <dd
          className={`break-words ${
            geminiSnap.status === 'error'
              ? 'text-[#FF7769]'
              : geminiSnap.status === 'ok'
                ? 'text-[#81B64C]'
                : 'text-[#BABABA]'
          }`}
        >
          {geminiSnap.status === 'idle'
            ? '—'
            : `${geminiSnap.statusCode ?? '—'} · ${geminiSnap.errorMessage}`}
          {geminiSnap.rawError ? ` (${geminiSnap.rawError.slice(0, 90)})` : ''}
        </dd>

        <dt className="text-[#BABABA] pt-1 border-t border-[#3C3A37]">Экран</dt>
        <dd className="pt-1 border-t border-[#3C3A37] break-words">
          scrollY: {viewportMetrics.scrollY} / размер доски: {boardSize} / visualViewport.height: {viewportMetrics.vvHeight}
        </dd>

        <dt className="text-[#BABABA] pt-1 border-t border-[#3C3A37]">Иконки и манифест</dt>
        <dd className="pt-1 border-t border-[#3C3A37] space-y-0.5">
          {Object.keys(assetStatuses).length === 0 ? (
            <span className="text-[#BABABA]">Проверка…</span>
          ) : (
            Object.entries(assetStatuses).map(([u, status]) => (
              <div key={u} className="flex justify-between gap-1">
                <span className="truncate max-w-[170px]" title={u}>{u}</span>
                <span className={status === 200 ? 'text-[#81B64C] font-bold' : 'text-[#FF7769] font-bold'}>
                  {status}
                </span>
              </div>
            ))
          )}
        </dd>
      </dl>
    </div>
  );
};
