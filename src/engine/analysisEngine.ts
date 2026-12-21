import { Chess } from 'chess.js';
import type { EngineLine, EvalScore, MoveClassificationId, PieceColor } from '../types/chess';
import { classifyMove, formatEval } from './classification';
import { countPieces, queryLichessTablebase } from './externalChessData';
import {
  isStockfishAssetCached,
  loadCachedStockfishAsset,
  recordEngineLoadTime,
  warmFullNnueInBackground,
} from './stockfishAssetCache';

export type AnalysisSource =
  | 'cache'
  | 'hint'
  | 'book'
  | 'forced'
  | 'mate'
  | 'tablebase'
  | 'fast'
  | 'deep'
  | 'idle';

export interface CachedEval {
  fenKey: string;
  lines: EngineLine[];
  score: EvalScore;
  bestMoveUci: string;
  bestMoveSan: string;
  depth: number;
  timeMs: number;
  source: AnalysisSource;
  tablebaseLabel?: string;
}

export interface AnalysisDebugSnapshot {
  ready: boolean;
  loading: boolean;
  engineLabel: string;
  engineLoadMs: number | null;
  cacheSize: number;
  evalDepth: number;
  evalTimeMs: number;
  evalSource: AnalysisSource;
  lastMoveFrom: string;
  lastMoveTo: string;
}

export interface TwoStageEvalResult {
  classification: MoveClassificationId;
  evalBefore: EvalScore;
  evalAfter: EvalScore;
  winProbBefore: number;
  winProbAfter: number;
  winProbLoss: number;
  bestMoveUci?: string;
  bestMoveSan?: string;
  bestLinesBefore: EngineLine[];
  isSacrifice: boolean;
  depth: number;
  timeMs: number;
  source: AnalysisSource;
}

interface ActiveWorkerSearch {
  id: number;
  fen: string;
  fenKey: string;
  multiPV: number;
  startedAt: number;
  maxTimeMs?: number;
  stopTimer?: number;
  cancelled: boolean;
  linesMap: Map<number, EngineLine>;
  lastDepth: number;
  lastNps: number;
  onProgress?: (info: { lines: EngineLine[]; depth: number; elapsedMs: number }) => void;
  resolve: (result: CachedEval | null) => void;
}

export interface EvalJobInput {
  ply: number;
  fenBefore: string;
  fenAfter: string;
  moveUci: string;
  moveSan: string;
  moverColor: PieceColor;
  isBookMove: boolean;
  hintLinesBefore?: EngineLine[];
  hintEvalBefore?: EvalScore;
  /** Latest requested job ID from caller — stale jobs are ignored */
  sessionId: number;
  isCurrentSession: () => boolean;
  onUpdate: (stage: 'instant' | 'fast' | 'deep', result: TwoStageEvalResult) => void;
}

export function normalizeFenKey(fen: string): string {
  const parts = fen.trim().split(/\s+/);
  return parts.length >= 4 ? parts.slice(0, 4).join(' ') : fen.trim();
}

function pvUciToSan(fen: string, pvUci: string[]): string[] {
  const result: string[] = [];
  try {
    const game = new Chess(fen);
    for (const uci of pvUci) {
      if (uci.length < 4) break;
      const moved = game.move({
        from: uci.slice(0, 2),
        to: uci.slice(2, 4),
        promotion: uci.length > 4 ? uci[4] : undefined,
      });
      if (!moved) break;
      result.push(moved.san);
    }
  } catch {
    // partial PV ok
  }
  return result;
}

/**
 * Dedicated Stockfish Web Worker strictly for position analysis & move classification.
 * Completely isolated from the playing bot Worker (stockfishEngine) so analysis,
 * bots, and pondering never contend with each other.
 */
class AnalysisEngine {
  private worker: Worker | null = null;
  private ready = false;
  private readyPromise: Promise<void> | null = null;
  private activeSearch: ActiveWorkerSearch | null = null;
  private pendingStopPromise: Promise<void> | null = null;
  private resolvePendingStop: (() => void) | null = null;
  private nextSearchId = 1;

  // Shared FEN evaluation cache
  private evalCache = new Map<string, CachedEval>();

  // Priority queue: at most 1 active analysis; latest move preempts, skipped moves run in background
  private backgroundQueue: Array<() => Promise<void>> = [];
  private priorityRunning = false;
  private priorityToken = 0;
  private backgroundDraining = false;

  private usingFullNnue = false;
  private pendingUpgradeToFull = false;

  private debugListeners = new Set<(snap: AnalysisDebugSnapshot) => void>();
  private debug: AnalysisDebugSnapshot = {
    ready: false,
    loading: false,
    engineLabel: 'Ожидание анализа',
    engineLoadMs: null,
    cacheSize: 0,
    evalDepth: 0,
    evalTimeMs: 0,
    evalSource: 'idle',
    lastMoveFrom: '',
    lastMoveTo: '',
  };

  public getDebugSnapshot(): AnalysisDebugSnapshot {
    return { ...this.debug };
  }

  public subscribeDebug(listener: (snap: AnalysisDebugSnapshot) => void): () => void {
    this.debugListeners.add(listener);
    listener(this.getDebugSnapshot());
    return () => {
      this.debugListeners.delete(listener);
    };
  }

  private updateDebug(patch: Partial<AnalysisDebugSnapshot>) {
    this.debug = { ...this.debug, ...patch, cacheSize: this.evalCache.size };
    const snap = this.getDebugSnapshot();
    this.debugListeners.forEach((cb) => cb(snap));
  }

  public setLastMoveDebug(from?: string | null, to?: string | null) {
    const f = from ?? '';
    const t = to ?? '';
    if (this.debug.lastMoveFrom === f && this.debug.lastMoveTo === t) return;
    this.updateDebug({ lastMoveFrom: f, lastMoveTo: t });
  }

  public getCachedEval(fen: string): CachedEval | null {
    return this.evalCache.get(normalizeFenKey(fen)) ?? null;
  }

  public putCachedEval(fen: string, entry: Omit<CachedEval, 'fenKey'>) {
    const key = normalizeFenKey(fen);
    const prev = this.evalCache.get(key);
    // Only overwrite if new result is at least as deep (or is tablebase/mate)
    if (!prev || entry.depth >= prev.depth || entry.source === 'tablebase' || entry.source === 'mate') {
      this.evalCache.set(key, { ...entry, fenKey: key });
      this.updateDebug({ cacheSize: this.evalCache.size });
    }
  }

  public clearCache() {
    this.evalCache.clear();
    this.updateDebug({ cacheSize: 0 });
  }

  private async initWorkerWithVariant(
    jsFile: string,
    wasmFile: string,
    label: string,
    isFullNnue: boolean
  ): Promise<void> {
    const t0 = performance.now();
    this.updateDebug({ loading: true, engineLabel: `Загрузка ${label}…` });
    const [jsAsset, wasmAsset] = await Promise.all([
      loadCachedStockfishAsset(jsFile),
      loadCachedStockfishAsset(wasmFile),
    ]);

    return new Promise<void>((resolve, reject) => {
      let worker: Worker | null = null;
      let uciOk = false;
      let settled = false;

      const fail = (err: Error) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timeout);
        if (worker) {
          try {
            worker.terminate();
          } catch {
            // ignore
          }
        }
        reject(err);
      };

      const timeout = window.setTimeout(() => fail(new Error(`Таймаут загрузки ${label}`)), 35000);

      try {
        worker = new Worker(`${jsAsset.blobUrl}#${encodeURIComponent(wasmAsset.blobUrl)}`);
      } catch {
        try {
          worker = new Worker(`${jsAsset.url}#${encodeURIComponent(wasmAsset.blobUrl)}`);
        } catch (err) {
          fail(err instanceof Error ? err : new Error('Не удалось создать Worker анализа'));
          return;
        }
      }

      worker.onmessage = (event: MessageEvent) => {
        const line = typeof event.data === 'string' ? event.data.trim() : '';
        if (!line) return;

        if (!settled) {
          if (line === 'uciok') {
            uciOk = true;
            // Single-threaded so analysis never steals threads from the bot Worker
            worker!.postMessage('setoption name Hash value 64');
            worker!.postMessage('setoption name Move Overhead value 30');
            worker!.postMessage('setoption name MultiPV value 1');
            worker!.postMessage('isready');
          } else if (line === 'readyok' && uciOk) {
            settled = true;
            window.clearTimeout(timeout);
            const oldWorker = this.worker;
            this.worker = worker;
            this.ready = true;
            this.usingFullNnue = isFullNnue;
            if (oldWorker && oldWorker !== worker) {
              try {
                oldWorker.terminate();
              } catch {
                // ignore
              }
            }
            const loadMs = Math.round(performance.now() - t0);
            recordEngineLoadTime(loadMs);
            this.updateDebug({
              ready: true,
              loading: false,
              engineLabel: label,
              engineLoadMs: loadMs,
            });
            resolve();
          }
          return;
        }

        this.handleLine(line);
      };

      worker.onerror = () => {
        if (!settled) {
          fail(new Error(`Ошибка Worker (${label})`));
        } else if (this.activeSearch) {
          const s = this.activeSearch;
          this.clearSearchTimer(s);
          this.activeSearch = null;
          this.releasePendingStop();
          s.resolve(null);
        }
      };

      worker.postMessage('uci');
    });
  }

  private async upgradeToFullIfIdle() {
    if (this.usingFullNnue || this.activeSearch || this.priorityRunning) return;
    try {
      this.pendingUpgradeToFull = false;
      await this.initWorkerWithVariant(
        'stockfish-19-single.js',
        'stockfish-19-single.wasm',
        'SF 19 Анализ (SP)',
        true
      );
    } catch {
      // keep fast analyzer
    }
  }

  private ensureWorker(): Promise<void> {
    if (this.ready && this.worker) {
      if (this.pendingUpgradeToFull && !this.usingFullNnue && !this.activeSearch) {
        void this.upgradeToFullIfIdle();
      }
      return Promise.resolve();
    }
    if (this.readyPromise) return this.readyPromise;

    this.readyPromise = (async () => {
      const fullCached = await isStockfishAssetCached('stockfish-19-single.wasm');
      if (fullCached) {
        try {
          await this.initWorkerWithVariant(
            'stockfish-19-single.js',
            'stockfish-19-single.wasm',
            'SF 19 Анализ (SP)',
            true
          );
          return;
        } catch {
          // fallback to lite
        }
      }

      try {
        await this.initWorkerWithVariant(
          'stockfish-19-lite-single.js',
          'stockfish-19-lite-single.wasm',
          'SF 19 Быстрый анализ',
          false
        );
        warmFullNnueInBackground(() => {
          this.pendingUpgradeToFull = true;
          if (!this.activeSearch && !this.priorityRunning) {
            void this.upgradeToFullIfIdle();
          }
        });
        return;
      } catch {
        // fallback to full directly
      }

      try {
        await this.initWorkerWithVariant(
          'stockfish-19-single.js',
          'stockfish-19-single.wasm',
          'SF 19 Анализ (SP)',
          true
        );
      } catch (err) {
        this.updateDebug({ loading: false, ready: false, engineLabel: 'Ошибка анализатора' });
        this.readyPromise = null;
        throw err instanceof Error ? err : new Error('Не удалось запустить анализатор');
      }
    })();

    return this.readyPromise;
  }

  private clearSearchTimer(s: ActiveWorkerSearch) {
    if (s.stopTimer !== undefined) {
      window.clearTimeout(s.stopTimer);
      s.stopTimer = undefined;
    }
  }

  private releasePendingStop() {
    if (this.resolvePendingStop) {
      const r = this.resolvePendingStop;
      this.resolvePendingStop = null;
      this.pendingStopPromise = null;
      r();
    }
  }

  private async waitForPendingStop() {
    if (!this.pendingStopPromise) return;
    await Promise.race([
      this.pendingStopPromise,
      new Promise<void>((resolve) => window.setTimeout(resolve, 400)),
    ]);
  }

  public stopActive() {
    const s = this.activeSearch;
    if (!s || s.cancelled) return;
    s.cancelled = true;
    this.clearSearchTimer(s);
    if (!this.pendingStopPromise) {
      this.pendingStopPromise = new Promise<void>((resolve) => {
        this.resolvePendingStop = resolve;
      });
    }
    if (this.worker) {
      this.worker.postMessage('stop');
    } else {
      this.activeSearch = null;
      this.releasePendingStop();
    }
  }

  public cancelAll() {
    this.backgroundQueue = [];
    this.stopActive();
  }

  private handleLine(line: string) {
    const s = this.activeSearch;
    if (!s) return;

    if (line.startsWith('info ')) {
      const depthMatch = line.match(/\bdepth\s+(\d+)/);
      const npsMatch = line.match(/\bnps\s+(\d+)/);
      if (depthMatch) s.lastDepth = Math.max(s.lastDepth, Number(depthMatch[1]));
      if (npsMatch) s.lastNps = Number(npsMatch[1]);

      if (
        !s.cancelled &&
        line.includes(' pv ') &&
        !line.includes('lowerbound') &&
        !line.includes('upperbound')
      ) {
        const multipvMatch = line.match(/\bmultipv\s+(\d+)/);
        const cpMatch = line.match(/\bscore\s+cp\s+(-?\d+)/);
        const mateMatch = line.match(/\bscore\s+mate\s+(-?\d+)/);
        const pvMatch = line.match(/\bpv\s+(.+)$/);
        if (!pvMatch) return;

        const rank = multipvMatch ? Number(multipvMatch[1]) : 1;
        const depth = depthMatch ? Number(depthMatch[1]) : s.lastDepth || 1;
        const pvUci = pvMatch[1].trim().split(/\s+/).filter(Boolean);
        if (pvUci.length === 0) return;

        const turn = s.fen.split(' ')[1];
        const flip = turn === 'b' ? -1 : 1;
        let score: EvalScore = { cp: 0, mate: null };
        if (mateMatch) {
          score = { cp: 0, mate: Number(mateMatch[1]) * flip };
        } else if (cpMatch) {
          score = { cp: Number(cpMatch[1]) * flip, mate: null };
        }

        const existing = s.linesMap.get(rank);
        const shouldParseSan = Boolean(s.onProgress) || depth >= 8 || !existing;
        const pvSan = shouldParseSan ? pvUciToSan(s.fen, pvUci.slice(0, s.onProgress ? 8 : 2)) : existing?.pvSan ?? [];
        const engineLine: EngineLine = {
          rank,
          depth,
          score,
          evalText: formatEval(score),
          bestMoveUci: pvUci[0],
          bestMoveSan: pvSan[0] || pvUci[0],
          pvUci,
          pvSan,
        };

        if (!existing || depth >= existing.depth) {
          s.linesMap.set(rank, engineLine);
        }

        if (s.onProgress) {
          const sorted = Array.from(s.linesMap.values()).sort((a, b) => a.rank - b.rank);
          s.onProgress({
            lines: sorted,
            depth: s.lastDepth,
            elapsedMs: Math.round(performance.now() - s.startedAt),
          });
        }
      }
      return;
    }

    if (line.startsWith('bestmove ')) {
      this.clearSearchTimer(s);
      const elapsedMs = Math.round(performance.now() - s.startedAt);
      const lines = Array.from(s.linesMap.values())
        .sort((a, b) => a.rank - b.rank)
        .map((ln) => {
          if (ln.pvSan.length < Math.min(6, ln.pvUci.length)) {
            const pvSan = pvUciToSan(s.fen, ln.pvUci.slice(0, 8));
            return { ...ln, bestMoveSan: pvSan[0] || ln.bestMoveSan, pvSan };
          }
          return ln;
        });
      const parts = line.split(/\s+/);
      const bestMoveUci =
        parts[1] && parts[1] !== '(none)' ? parts[1] : (lines[0]?.bestMoveUci ?? '');

      this.activeSearch = null;
      this.releasePendingStop();

      if (s.cancelled) {
        s.resolve(null);
        return;
      }

      const top = lines[0];
      const entry: CachedEval = {
        fenKey: s.fenKey,
        lines,
        score: top?.score ?? { cp: 0, mate: null },
        bestMoveUci: bestMoveUci || top?.bestMoveUci || '',
        bestMoveSan: top?.bestMoveSan || bestMoveUci || '',
        depth: s.lastDepth,
        timeMs: elapsedMs,
        source: s.lastDepth >= 16 ? 'deep' : 'fast',
      };

      // Cache result only if meaningful depth
      if (lines.length > 0 && s.lastDepth > 0) {
        this.putCachedEval(s.fen, entry);
      }

      s.resolve(entry);
    }
  }

  private async runSingleSearch(
    fen: string,
    opts: {
      depth: number;
      maxTimeMs?: number;
      multiPV?: number;
      onProgress?: ActiveWorkerSearch['onProgress'];
    }
  ): Promise<CachedEval | null> {
    await this.ensureWorker();
    await this.waitForPendingStop();
    const worker = this.worker;
    if (!worker) return null;

    // Terminal position check
    try {
      const g = new Chess(fen);
      if (g.isGameOver()) {
        const turn = g.turn();
        const isMate = g.isCheckmate();
        const score: EvalScore = isMate
          ? { cp: turn === 'w' ? -1500 : 1500, mate: 0 }
          : { cp: 0, mate: null };
        const entry: CachedEval = {
          fenKey: normalizeFenKey(fen),
          lines: [
            {
              rank: 1,
              depth: 0,
              score,
              evalText: isMate ? (turn === 'w' ? '0-1' : '1-0') : '0.0',
              bestMoveUci: '',
              bestMoveSan: '',
              pvUci: [],
              pvSan: [],
            },
          ],
          score,
          bestMoveUci: '',
          bestMoveSan: '',
          depth: 0,
          timeMs: 0,
          source: isMate ? 'mate' : 'fast',
        };
        this.putCachedEval(fen, entry);
        return entry;
      }
    } catch {
      return null;
    }

    const multiPV = Math.max(1, Math.min(2, opts.multiPV ?? 1));
    worker.postMessage(`setoption name MultiPV value ${multiPV}`);

    return new Promise<CachedEval | null>((resolve) => {
      const searchId = this.nextSearchId++;
      const s: ActiveWorkerSearch = {
        id: searchId,
        fen,
        fenKey: normalizeFenKey(fen),
        multiPV,
        startedAt: performance.now(),
        maxTimeMs: opts.maxTimeMs,
        cancelled: false,
        linesMap: new Map(),
        lastDepth: 0,
        lastNps: 0,
        onProgress: opts.onProgress,
        resolve,
      };
      this.activeSearch = s;

      worker.postMessage(`position fen ${fen}`);
      worker.postMessage(`go depth ${opts.depth}`);

      if (opts.maxTimeMs && opts.maxTimeMs > 0) {
        s.stopTimer = window.setTimeout(() => {
          if (this.activeSearch === s && !s.cancelled) {
            this.worker?.postMessage('stop');
          }
        }, opts.maxTimeMs);
      }
    });
  }

  private async drainBackground() {
    if (this.backgroundDraining || this.priorityRunning) return;
    this.backgroundDraining = true;
    try {
      while (!this.priorityRunning && this.backgroundQueue.length > 0) {
        const next = this.backgroundQueue.shift();
        if (next) {
          await next();
        }
      }
    } finally {
      this.backgroundDraining = false;
    }
  }

  /**
   * Analyze a position for Hints ("Подсказки") or Game Review.
   * Uses the shared FEN cache and dedicated analysis Worker.
   */
  public async analyzePosition(
    fen: string,
    opts?: {
      depth?: number;
      maxTimeMs?: number;
      multiPV?: number;
      useCacheMinDepth?: number;
      onProgress?: ActiveWorkerSearch['onProgress'];
    }
  ): Promise<CachedEval | null> {
    const requestedDepth = opts?.depth ?? 18;
    const minCacheDepth = opts?.useCacheMinDepth ?? requestedDepth;
    const cached = this.getCachedEval(fen);
    if (cached && cached.depth >= minCacheDepth) {
      this.updateDebug({
        evalDepth: cached.depth,
        evalTimeMs: 0,
        evalSource: 'cache',
      });
      return cached;
    }

    const pieces = countPieces(fen);
    if (pieces <= 7) {
      const t0 = performance.now();
      const tb = await queryLichessTablebase(fen, { timeoutMs: 400 });
      if (tb) {
        const game = new Chess(fen);
        const score: EvalScore =
          tb.category === 'win' || tb.category === 'maybe-win' || tb.category === 'cursed-win'
            ? { cp: game.turn() === 'w' ? 900 : -900, mate: null }
            : tb.category === 'loss' || tb.category === 'maybe-loss'
            ? { cp: game.turn() === 'w' ? -900 : 900, mate: null }
            : { cp: 0, mate: null };
        const tbEntry: CachedEval = {
          fenKey: normalizeFenKey(fen),
          lines: [
            {
              rank: 1,
              depth: 0,
              score,
              evalText: tb.labelRu,
              bestMoveUci: tb.uci,
              bestMoveSan: tb.san,
              pvUci: [tb.uci],
              pvSan: [tb.san],
            },
          ],
          score,
          bestMoveUci: tb.uci,
          bestMoveSan: tb.san,
          depth: 0,
          timeMs: Math.round(performance.now() - t0),
          source: 'tablebase',
          tablebaseLabel: tb.labelRu,
        };
        this.putCachedEval(fen, tbEntry);
        this.updateDebug({
          evalDepth: 0,
          evalTimeMs: tbEntry.timeMs,
          evalSource: 'tablebase',
        });
        return tbEntry;
      }
    }

    this.stopActive();
    this.priorityRunning = true;
    try {
      const res = await this.runSingleSearch(fen, {
        depth: requestedDepth,
        maxTimeMs: opts?.maxTimeMs,
        multiPV: opts?.multiPV ?? 1,
        onProgress: opts?.onProgress,
      });
      if (res) {
        this.updateDebug({
          evalDepth: res.depth,
          evalTimeMs: res.timeMs,
          evalSource: res.source,
        });
      }
      return res;
    } finally {
      this.priorityRunning = false;
      void this.drainBackground();
    }
  }

  /**
   * Fast, stable two-stage move evaluation:
   * 1. Instant zero-search shortcuts: mate ('#'), book, forced single legal move, matched hint best move.
   * 2. Stage 1 (fast): depth 10–12 / ~220 ms -> sticker shows almost immediately.
   * 3. Stage 2 (deep): background refinement up to depth 18 -> smoothly updates sticker if changed.
   * Reuses FEN cache for position BEFORE the move so normally only ONE search is needed after a move.
   */
  public evaluateMoveTwoStage(job: EvalJobInput): () => void {
    const tStart = performance.now();

    // Instant case 1: Checkmate
    if (job.moveSan.endsWith('#')) {
      const score: EvalScore = { cp: job.moverColor === 'w' ? 1500 : -1500, mate: job.moverColor === 'w' ? 1 : -1 };
      const res: TwoStageEvalResult = {
        classification: 'best',
        evalBefore: job.hintEvalBefore ?? this.getCachedEval(job.fenBefore)?.score ?? score,
        evalAfter: score,
        winProbBefore: job.moverColor === 'w' ? 100 : 100,
        winProbAfter: 100,
        winProbLoss: 0,
        bestMoveUci: job.moveUci,
        bestMoveSan: job.moveSan,
        bestLinesBefore: job.hintLinesBefore ?? [],
        isSacrifice: false,
        depth: 0,
        timeMs: 0,
        source: 'mate',
      };
      this.updateDebug({ evalDepth: 0, evalTimeMs: 0, evalSource: 'mate' });
      job.onUpdate('instant', res);
      return () => {};
    }

    // Instant case 2: Book move (first 24 plies)
    if (job.isBookMove && job.ply <= 24) {
      const cachedBefore = this.getCachedEval(job.fenBefore);
      const cachedAfter = this.getCachedEval(job.fenAfter);
      const evalBefore = job.hintEvalBefore ?? cachedBefore?.score ?? { cp: 20, mate: null };
      const evalAfter = cachedAfter?.score ?? evalBefore;
      const cls = classifyMove({
        fenBefore: job.fenBefore,
        fenAfter: job.fenAfter,
        moveUci: job.moveUci,
        moveSan: job.moveSan,
        moverColor: job.moverColor,
        evalBefore,
        evalAfter,
        bestLinesBefore: job.hintLinesBefore ?? cachedBefore?.lines ?? [],
        isBookMove: true,
        ply: job.ply,
      });
      this.updateDebug({ evalDepth: 0, evalTimeMs: 0, evalSource: 'book' });
      job.onUpdate('instant', {
        ...cls,
        evalBefore,
        evalAfter,
        bestMoveUci: job.hintLinesBefore?.[0]?.bestMoveUci ?? cachedBefore?.bestMoveUci,
        bestMoveSan: job.hintLinesBefore?.[0]?.bestMoveSan ?? cachedBefore?.bestMoveSan,
        bestLinesBefore: job.hintLinesBefore ?? cachedBefore?.lines ?? [],
        depth: 0,
        timeMs: 0,
        source: 'book',
      });
      return () => {};
    }

    // Instant case 3: Single legal move in position before
    try {
      const beforeGame = new Chess(job.fenBefore);
      if (beforeGame.moves().length === 1) {
        const cachedBefore = this.getCachedEval(job.fenBefore);
        const evalBefore = job.hintEvalBefore ?? cachedBefore?.score ?? { cp: 0, mate: null };
        const cachedAfter = this.getCachedEval(job.fenAfter);
        const evalAfter = cachedAfter?.score ?? evalBefore;
        const winProbBefore = job.moverColor === 'w' ? (evalBefore.cp >= 0 ? 50 : 50) : 50;
        const cls = classifyMove({
          fenBefore: job.fenBefore,
          fenAfter: job.fenAfter,
          moveUci: job.moveUci,
          moveSan: job.moveSan,
          moverColor: job.moverColor,
          evalBefore,
          evalAfter,
          bestLinesBefore: [{
            rank: 1,
            depth: 0,
            score: evalBefore,
            evalText: formatEval(evalBefore),
            bestMoveUci: job.moveUci,
            bestMoveSan: job.moveSan,
            pvUci: [job.moveUci],
            pvSan: [job.moveSan],
          }],
          isBookMove: false,
          ply: job.ply,
        });
        this.updateDebug({ evalDepth: 0, evalTimeMs: 0, evalSource: 'forced' });
        job.onUpdate('instant', {
          ...cls,
          classification: 'best',
          evalBefore,
          evalAfter,
          winProbBefore: cls.winProbBefore || winProbBefore,
          winProbAfter: cls.winProbAfter || winProbBefore,
          winProbLoss: 0,
          bestMoveUci: job.moveUci,
          bestMoveSan: job.moveSan,
          bestLinesBefore: cachedBefore?.lines ?? [],
          depth: 0,
          timeMs: 0,
          source: 'forced',
        });
        return () => {};
      }
    } catch {
      // ignore malformed fen
    }

    // Grab cached evalBefore (from hint or previous position)
    const cachedBefore = this.getCachedEval(job.fenBefore);
    const linesBeforeKnown =
      job.hintLinesBefore && job.hintLinesBefore.length > 0
        ? job.hintLinesBefore
        : cachedBefore?.lines ?? [];
    const knownBestUci = linesBeforeKnown[0]?.bestMoveUci || cachedBefore?.bestMoveUci || '';

    // Instant case 4: Move matches already-computed best move from hint/cache!
    if (knownBestUci && knownBestUci === job.moveUci) {
      const evalBefore = job.hintEvalBefore ?? cachedBefore?.score ?? { cp: 0, mate: null };
      const cachedAfter = this.getCachedEval(job.fenAfter);
      const evalAfter = cachedAfter?.score ?? evalBefore;
      const cls = classifyMove({
        fenBefore: job.fenBefore,
        fenAfter: job.fenAfter,
        moveUci: job.moveUci,
        moveSan: job.moveSan,
        moverColor: job.moverColor,
        evalBefore,
        evalAfter,
        bestLinesBefore: linesBeforeKnown,
        isBookMove: false,
        ply: job.ply,
        bestReplyUci: cachedAfter?.bestMoveUci,
      });
      this.updateDebug({
        evalDepth: cachedBefore?.depth ?? linesBeforeKnown[0]?.depth ?? 0,
        evalTimeMs: 0,
        evalSource: 'hint',
      });
      job.onUpdate('instant', {
        ...cls,
        classification: cls.classification === 'brilliant' || cls.classification === 'great' ? cls.classification : 'best',
        evalBefore,
        evalAfter,
        bestMoveUci: knownBestUci,
        bestMoveSan: linesBeforeKnown[0]?.bestMoveSan ?? job.moveSan,
        bestLinesBefore: linesBeforeKnown,
        depth: cachedBefore?.depth ?? linesBeforeKnown[0]?.depth ?? 0,
        timeMs: 0,
        source: 'hint',
      });
      // Still refine fenAfter in background so the NEXT move has a fresh cached evalBefore
      if (!cachedAfter || cachedAfter.depth < 14) {
        this.backgroundQueue.push(async () => {
          if (this.priorityRunning) return;
          await this.runSingleSearch(job.fenAfter, { depth: 18, maxTimeMs: 2200, multiPV: 1 });
        });
        void this.drainBackground();
      }
      return () => {};
    }

    // Check if BOTH before and after are already cached deeply (rewind!)
    const cachedAfter = this.getCachedEval(job.fenAfter);
    if (
      (linesBeforeKnown.length > 0 || cachedBefore) &&
      cachedAfter &&
      cachedAfter.depth >= 10
    ) {
      const evalBefore = job.hintEvalBefore ?? cachedBefore?.score ?? { cp: 0, mate: null };
      const cls = classifyMove({
        fenBefore: job.fenBefore,
        fenAfter: job.fenAfter,
        moveUci: job.moveUci,
        moveSan: job.moveSan,
        moverColor: job.moverColor,
        evalBefore,
        evalAfter: cachedAfter.score,
        bestLinesBefore: linesBeforeKnown,
        isBookMove: false,
        ply: job.ply,
        bestReplyUci: cachedAfter.bestMoveUci,
      });
      this.updateDebug({
        evalDepth: cachedAfter.depth,
        evalTimeMs: 0,
        evalSource: 'cache',
      });
      job.onUpdate(cachedAfter.depth >= 16 ? 'deep' : 'fast', {
        ...cls,
        evalBefore,
        evalAfter: cachedAfter.score,
        bestMoveUci: linesBeforeKnown[0]?.bestMoveUci ?? cachedBefore?.bestMoveUci,
        bestMoveSan: linesBeforeKnown[0]?.bestMoveSan ?? cachedBefore?.bestMoveSan,
        bestLinesBefore: linesBeforeKnown,
        depth: cachedAfter.depth,
        timeMs: 0,
        source: 'cache',
      });
      if (cachedAfter.depth >= 16) return () => {};
    }

    let cancelled = false;
    const cancel = () => {
      cancelled = true;
    };

    const runDeepBackground = () => {
      if (cancelled) return;
      this.backgroundQueue.push(async () => {
        if (cancelled || this.priorityRunning) return;
        const tDeep = performance.now();
        const latestBefore = this.getCachedEval(job.fenBefore);
        const beforeLinesDeep =
          linesBeforeKnown.length > 0 ? linesBeforeKnown : latestBefore?.lines ?? [];
        if (beforeLinesDeep.length === 0) {
          await this.runSingleSearch(job.fenBefore, {
            depth: 12,
            maxTimeMs: 450,
            multiPV: 1,
          });
          if (cancelled || this.priorityRunning) return;
        }
        const deepAfter = await this.runSingleSearch(job.fenAfter, {
          depth: 18,
          maxTimeMs: 3200,
          multiPV: 1,
        });
        if (cancelled || !deepAfter) return;

        const refreshedBefore = this.getCachedEval(job.fenBefore);
        const finalBeforeLines =
          linesBeforeKnown.length > 0 ? linesBeforeKnown : refreshedBefore?.lines ?? [];
        const evalBeforeDeep =
          job.hintEvalBefore ?? refreshedBefore?.score ?? { cp: 0, mate: null };

        const clsDeep = classifyMove({
          fenBefore: job.fenBefore,
          fenAfter: job.fenAfter,
          moveUci: job.moveUci,
          moveSan: job.moveSan,
          moverColor: job.moverColor,
          evalBefore: evalBeforeDeep,
          evalAfter: deepAfter.score,
          bestLinesBefore: finalBeforeLines,
          isBookMove: false,
          ply: job.ply,
          bestReplyUci: deepAfter.bestMoveUci,
        });

        const deepElapsed = Math.round(performance.now() - tDeep);
        if (job.isCurrentSession()) {
          this.updateDebug({
            evalDepth: deepAfter.depth,
            evalTimeMs: deepElapsed,
            evalSource: 'deep',
          });
        }

        job.onUpdate('deep', {
          ...clsDeep,
          evalBefore: evalBeforeDeep,
          evalAfter: deepAfter.score,
          bestMoveUci: finalBeforeLines[0]?.bestMoveUci,
          bestMoveSan: finalBeforeLines[0]?.bestMoveSan,
          bestLinesBefore: finalBeforeLines,
          depth: deepAfter.depth,
          timeMs: deepElapsed,
          source: 'deep',
        });
      });

      void this.drainBackground();
    };

    const myToken = ++this.priorityToken;
    const isStillLatest = () => this.priorityToken === myToken && !cancelled && job.isCurrentSession();

    const runPriority = async () => {
      this.stopActive();
      this.priorityRunning = true;
      let preempted = false;

      try {
        let beforeLines = linesBeforeKnown;
        let evalBefore: EvalScore =
          job.hintEvalBefore ?? cachedBefore?.score ?? { cp: 0, mate: null };
        if (beforeLines.length === 0) {
          const freshBefore = await this.runSingleSearch(job.fenBefore, {
            depth: 11,
            maxTimeMs: 220,
            multiPV: 1,
          });
          if (!isStillLatest()) {
            preempted = !cancelled && job.isCurrentSession();
            return;
          }
          if (freshBefore) {
            beforeLines = freshBefore.lines;
            evalBefore = freshBefore.score;
          }
        }

        // Stage 1: Fast search (depth 11 or 220 ms)
        const fastAfter = await this.runSingleSearch(job.fenAfter, {
          depth: 11,
          maxTimeMs: 220,
          multiPV: 1,
        });
        if (!isStillLatest()) {
          preempted = !cancelled && job.isCurrentSession();
          return;
        }

        if (fastAfter) {
          const elapsed = Math.round(performance.now() - tStart);
          const clsFast = classifyMove({
            fenBefore: job.fenBefore,
            fenAfter: job.fenAfter,
            moveUci: job.moveUci,
            moveSan: job.moveSan,
            moverColor: job.moverColor,
            evalBefore,
            evalAfter: fastAfter.score,
            bestLinesBefore: beforeLines,
            isBookMove: false,
            ply: job.ply,
            bestReplyUci: fastAfter.bestMoveUci,
          });

          this.updateDebug({
            evalDepth: fastAfter.depth,
            evalTimeMs: elapsed,
            evalSource: 'fast',
          });

          job.onUpdate('fast', {
            ...clsFast,
            evalBefore,
            evalAfter: fastAfter.score,
            bestMoveUci: beforeLines[0]?.bestMoveUci,
            bestMoveSan: beforeLines[0]?.bestMoveSan,
            bestLinesBefore: beforeLines,
            depth: fastAfter.depth,
            timeMs: elapsed,
            source: 'fast',
          });
        }
      } finally {
        if (this.priorityToken === myToken) {
          this.priorityRunning = false;
        }
      }

      // If preempted by a newer move, still finish this skipped move in background when idle
      if (preempted || !cancelled) {
        runDeepBackground();
      }
    };

    void runPriority();
    return cancel;
  }
}

export const analysisEngine = new AnalysisEngine();
