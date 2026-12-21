import { Chess } from 'chess.js';
import type { EngineLine, EvalScore, HintTimeMode } from '../types/chess';
import { formatEval } from './classification';
import {
  countPieces,
  queryLichessCloudEval,
  queryLichessOpeningBook,
  queryLichessTablebase,
} from './externalChessData';
import { getEcoBookMove } from '../data/ecoBook';
import {
  isStockfishAssetCached,
  loadCachedStockfishAsset,
  recordEngineLoadTime,
  warmFullNnueInBackground,
} from './stockfishAssetCache';
import { analysisEngine, normalizeFenKey } from './analysisEngine';

export interface HintModeConfig {
  id: HintTimeMode;
  label: string;
  maxTimeMs: number;
  maxDepth: number;
  subtitle: string;
}

export const HINT_MODE_CONFIGS: Record<HintTimeMode, HintModeConfig> = {
  bullet: {
    id: 'bullet',
    label: 'Пуля',
    maxTimeMs: 300,
    maxDepth: 12,
    subtitle: 'до 300 мс · глубина до 12',
  },
  blitz: {
    id: 'blitz',
    label: 'Блиц',
    maxTimeMs: 1000,
    maxDepth: 16,
    subtitle: 'до 1 с · глубина до 16',
  },
  rapid: {
    id: 'rapid',
    label: 'Рапид',
    maxTimeMs: 3000,
    maxDepth: 22,
    subtitle: 'до 3 с · глубина до 22',
  },
};

export type HintSource = 'book' | 'tablebase' | 'cloud' | 'stockfish' | 'cache' | 'mate';

export interface HintResult {
  bestLine: EngineLine | null;
  score: EvalScore;
  depth: number;
  source: HintSource;
  tablebaseLabel?: string;
  openingLabel?: string;
  elapsedMs: number;
}

export interface HintDebugSnapshot {
  ready: boolean;
  loading: boolean;
  loadProgressPct: number;
  engineLabel: string;
  engineLoadMs: number | null;
  firstHintMs: number | null;
  currentDepth: number;
  source: HintSource | 'idle';
}

interface ActiveHintSearch {
  id: number;
  fen: string;
  maxDepth: number;
  maxTimeMs: number;
  startedAt: number;
  stopTimer?: number;
  cancelled: boolean;
  bestLine: EngineLine | null;
  lastEmittedDepth: number;
  lastEmittedMove: string;
  lastEmittedEval: string;
  firstHintRecorded: boolean;
  lastDepth: number;
  onProgress?: (info: {
    bestLine: EngineLine;
    score: EvalScore;
    depth: number;
    source: HintSource;
  }) => void;
  resolve: (result: HintResult | null) => void;
}

function uciToSingleSan(fen: string, pvUci: string[], maxMoves = 1): string[] {
  const result: string[] = [];
  try {
    const game = new Chess(fen);
    const limit = Math.min(maxMoves, pvUci.length);
    for (let i = 0; i < limit; i++) {
      const uci = pvUci[i];
      if (!uci || uci.length < 4) break;
      const moved = game.move({
        from: uci.slice(0, 2),
        to: uci.slice(2, 4),
        promotion: uci.length > 4 ? uci[4] : undefined,
      });
      if (!moved) break;
      result.push(moved.san);
    }
  } catch {
    // partial PV
  }
  return result;
}

class HintEngine {
  private worker: Worker | null = null;
  private ready = false;
  private usingFullNnue = false;
  private readyPromise: Promise<void> | null = null;
  private activeSearch: ActiveHintSearch | null = null;
  private pendingStopPromise: Promise<void> | null = null;
  private resolvePendingStop: (() => void) | null = null;
  private nextSearchId = 1;
  private pendingUpgradeToFull = false;
  private hintRequestToken = 0;

  private debugListeners = new Set<(snap: HintDebugSnapshot) => void>();
  private debug: HintDebugSnapshot = {
    ready: false,
    loading: false,
    loadProgressPct: 0,
    engineLabel: 'Ожидание подсказок',
    engineLoadMs: null,
    firstHintMs: null,
    currentDepth: 0,
    source: 'idle',
  };

  public getDebugSnapshot(): HintDebugSnapshot {
    return { ...this.debug };
  }

  public subscribeDebug(cb: (snap: HintDebugSnapshot) => void): () => void {
    this.debugListeners.add(cb);
    cb(this.getDebugSnapshot());
    return () => {
      this.debugListeners.delete(cb);
    };
  }

  private updateDebug(patch: Partial<HintDebugSnapshot>) {
    this.debug = { ...this.debug, ...patch };
    const snap = this.getDebugSnapshot();
    this.debugListeners.forEach((cb) => cb(snap));
  }

  /**
   * Schedules asynchronous Worker initialization strictly after the first browser render.
   */
  public scheduleWarmup() {
    if (this.ready || this.readyPromise) return;
    const run = () => {
      void this.ensureWorker().catch(() => {});
    };
    if (typeof window === 'undefined') return;
    window.requestAnimationFrame(() => {
      if (typeof window.requestIdleCallback === 'function') {
        window.requestIdleCallback(run, { timeout: 120 });
      } else {
        globalThis.setTimeout(run, 0);
      }
    });
  }

  private async initWorkerWithVariant(
    jsFile: string,
    wasmFile: string,
    label: string,
    isFullNnue: boolean
  ): Promise<void> {
    const t0 = performance.now();
    this.updateDebug({ loading: true, loadProgressPct: 5, engineLabel: `Загрузка ${label}…` });

    const [jsAsset, wasmAsset] = await Promise.all([
      loadCachedStockfishAsset(jsFile),
      loadCachedStockfishAsset(wasmFile, (pct) => {
        this.updateDebug({ loadProgressPct: Math.min(92, Math.max(8, Math.round(pct * 0.9))) });
      }),
    ]);

    this.updateDebug({ loadProgressPct: 95 });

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

      const timeout = window.setTimeout(() => fail(new Error(`Таймаут ${label}`)), 35000);

      try {
        const workerUrl = `${jsAsset.blobUrl}#${encodeURIComponent(wasmAsset.blobUrl)}`;
        worker = new Worker(workerUrl);
      } catch {
        try {
          worker = new Worker(`${jsAsset.url}#${encodeURIComponent(wasmAsset.blobUrl)}`);
        } catch (err) {
          fail(err instanceof Error ? err : new Error(`Не удалось создать Worker (${label})`));
          return;
        }
      }

      worker.onmessage = (event: MessageEvent) => {
        const line = typeof event.data === 'string' ? event.data.trim() : '';
        if (!line) return;

        if (!settled) {
          if (line === 'uciok') {
            uciOk = true;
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
            const totalMs = Math.round(performance.now() - t0);
            recordEngineLoadTime(totalMs);
            this.updateDebug({
              ready: true,
              loading: false,
              loadProgressPct: 100,
              engineLabel: label,
              engineLoadMs: totalMs,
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

  private ensureWorker(): Promise<void> {
    if (this.ready && this.worker) {
      if (this.pendingUpgradeToFull && !this.usingFullNnue && !this.activeSearch) {
        this.pendingUpgradeToFull = false;
        void this.upgradeToFullNnueIfIdle();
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
            'SF 19 NNUE (SP)',
            true
          );
          return;
        } catch {
          // fall back to lite below
        }
      }

      // Cold cache: load 1.8 MB Lite immediately so hints appear in ~1s instead of minutes,
      // while caching Full 99 MB NNUE in the background for seamless upgrade & future visits.
      try {
        await this.initWorkerWithVariant(
          'stockfish-19-lite-single.js',
          'stockfish-19-lite-single.wasm',
          'SF 19 Быстрый старт',
          false
        );
        warmFullNnueInBackground(() => {
          this.pendingUpgradeToFull = true;
          if (!this.activeSearch) {
            void this.upgradeToFullNnueIfIdle();
          }
        });
        return;
      } catch {
        // Last try: full directly
      }

      try {
        await this.initWorkerWithVariant(
          'stockfish-19-single.js',
          'stockfish-19-single.wasm',
          'SF 19 NNUE (SP)',
          true
        );
      } catch (err) {
        this.updateDebug({
          loading: false,
          ready: false,
          loadProgressPct: 0,
          engineLabel: 'Ошибка движка',
        });
        this.readyPromise = null;
        throw err instanceof Error ? err : new Error('Не удалось запустить движок подсказок');
      }
    })();

    return this.readyPromise;
  }

  private async upgradeToFullNnueIfIdle() {
    if (this.usingFullNnue || this.activeSearch) return;
    try {
      this.pendingUpgradeToFull = false;
      await this.initWorkerWithVariant(
        'stockfish-19-single.js',
        'stockfish-19-single.wasm',
        'SF 19 NNUE (SP)',
        true
      );
    } catch {
      // Keep fast worker running if upgrade fails
    }
  }

  private clearSearchTimer(s: ActiveHintSearch) {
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
      new Promise<void>((resolve) => window.setTimeout(resolve, 350)),
    ]);
  }

  public stopActive() {
    this.hintRequestToken++;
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

  private handleLine(line: string) {
    const s = this.activeSearch;
    if (!s) return;

    if (line.startsWith('info ')) {
      const depthMatch = line.match(/\bdepth\s+(\d+)/);
      if (depthMatch) s.lastDepth = Math.max(s.lastDepth, Number(depthMatch[1]));

      if (
        !s.cancelled &&
        line.includes(' pv ') &&
        !line.includes('lowerbound') &&
        !line.includes('upperbound')
      ) {
        const multipvMatch = line.match(/\bmultipv\s+(\d+)/);
        const rank = multipvMatch ? Number(multipvMatch[1]) : 1;
        if (rank !== 1) return;

        const cpMatch = line.match(/\bscore\s+cp\s+(-?\d+)/);
        const mateMatch = line.match(/\bscore\s+mate\s+(-?\d+)/);
        const pvMatch = line.match(/\bpv\s+(.+)$/);
        if (!pvMatch) return;

        const depth = Math.min(s.maxDepth, depthMatch ? Number(depthMatch[1]) : s.lastDepth || 1);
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

        const evalText = formatEval(score);
        // Only emit/convert SAN once we hit depth >= 8 (fast first hint) or forced mate,
        // avoiding hundreds of Chess allocations at depths 1..7.
        const isFirstDisplayReady = depth >= 8 || mateMatch !== null || depth >= s.maxDepth;
        if (!isFirstDisplayReady) return;

        const moveChanged = pvUci[0] !== s.lastEmittedMove;
        const evalChanged = evalText !== s.lastEmittedEval;
        const depthAdvanced = depth > s.lastEmittedDepth;
        if (!moveChanged && !evalChanged && !depthAdvanced) return;

        const pvSan = uciToSingleSan(s.fen, pvUci, depth >= s.maxDepth ? 8 : 2);
        const engineLine: EngineLine = {
          rank: 1,
          depth,
          score,
          evalText,
          bestMoveUci: pvUci[0],
          bestMoveSan: pvSan[0] || pvUci[0],
          pvUci,
          pvSan,
        };
        s.bestLine = engineLine;
        s.lastEmittedDepth = depth;
        s.lastEmittedMove = pvUci[0];
        s.lastEmittedEval = evalText;

        if (!s.firstHintRecorded) {
          s.firstHintRecorded = true;
          const firstMs = Math.round(performance.now() - s.startedAt);
          this.updateDebug({ firstHintMs: firstMs, currentDepth: depth, source: 'stockfish' });
        } else {
          this.updateDebug({ currentDepth: depth });
        }

        s.onProgress?.({
          bestLine: engineLine,
          score,
          depth,
          source: 'stockfish',
        });
      }
      return;
    }

    if (line.startsWith('bestmove ')) {
      this.clearSearchTimer(s);
      const elapsedMs = Math.round(performance.now() - s.startedAt);
      const parts = line.split(/\s+/);
      const bestUci = parts[1] && parts[1] !== '(none)' ? parts[1] : s.bestLine?.bestMoveUci ?? '';

      this.activeSearch = null;
      this.releasePendingStop();

      if (s.cancelled) {
        s.resolve(null);
        return;
      }

      let finalLine = s.bestLine;
      if (finalLine && finalLine.pvSan.length < Math.min(7, finalLine.pvUci.length)) {
        const fullPvSan = uciToSingleSan(s.fen, finalLine.pvUci, 8);
        finalLine = {
          ...finalLine,
          bestMoveSan: fullPvSan[0] || finalLine.bestMoveSan,
          pvSan: fullPvSan.length > 0 ? fullPvSan : finalLine.pvSan,
        };
      } else if (!finalLine && bestUci) {
        const san = uciToSingleSan(s.fen, [bestUci], 1)[0] || bestUci;
        finalLine = {
          rank: 1,
          depth: Math.max(1, Math.min(s.maxDepth, s.lastDepth || 1)),
          score: { cp: 0, mate: null },
          evalText: '0.0',
          bestMoveUci: bestUci,
          bestMoveSan: san,
          pvUci: [bestUci],
          pvSan: [san],
        };
      }

      if (finalLine) {
        if (!s.firstHintRecorded) {
          this.updateDebug({
            firstHintMs: elapsedMs,
            currentDepth: finalLine.depth,
            source: 'stockfish',
          });
        } else {
          this.updateDebug({ currentDepth: finalLine.depth, source: 'stockfish' });
        }

        // Share into analysisEngine cache so evaluating user's next move skips fenBefore search
        analysisEngine.putCachedEval(s.fen, {
          lines: [finalLine],
          score: finalLine.score,
          bestMoveUci: finalLine.bestMoveUci,
          bestMoveSan: finalLine.bestMoveSan,
          depth: finalLine.depth,
          timeMs: elapsedMs,
          source: finalLine.depth >= 16 ? 'deep' : 'fast',
        });
      }

      if (this.pendingUpgradeToFull && !this.usingFullNnue) {
        void this.upgradeToFullNnueIfIdle();
      }

      s.resolve({
        bestLine: finalLine,
        score: finalLine?.score ?? { cp: 0, mate: null },
        depth: finalLine?.depth ?? 0,
        source: 'stockfish',
        elapsedMs,
      });
    }
  }

  /**
   * Computes hint for "Подсказки" mode strictly respecting Bullet / Blitz / Rapid limits:
   * - Local ECO book & Syzygy / Lichess Book / Cloud Eval run with <= 400ms timeout in parallel,
   *   never blocking Stockfish startup.
   * - First hint appears quickly (depth 8-10), then refines smoothly until maxDepth OR maxTimeMs.
   */
  public async getHint(
    fen: string,
    mode: HintTimeMode,
    opts?: {
      plyCount?: number;
      bypassCache?: boolean;
      onProgress?: ActiveHintSearch['onProgress'];
    }
  ): Promise<HintResult | null> {
    const cfg = HINT_MODE_CONFIGS[mode];
    const reqToken = ++this.hintRequestToken;
    const t0 = performance.now();

    // Stop any previous active search right away
    if (this.activeSearch && !this.activeSearch.cancelled) {
      this.activeSearch.cancelled = true;
      this.clearSearchTimer(this.activeSearch);
      if (!this.pendingStopPromise) {
        this.pendingStopPromise = new Promise<void>((resolve) => {
          this.resolvePendingStop = resolve;
        });
      }
      this.worker?.postMessage('stop');
    }

    // 1. Terminal check (0 ms)
    try {
      const g = new Chess(fen);
      if (g.isGameOver()) {
        const isMate = g.isCheckmate();
        const turn = g.turn();
        const score: EvalScore = isMate
          ? { cp: turn === 'w' ? -1500 : 1500, mate: 0 }
          : { cp: 0, mate: null };
        this.updateDebug({ firstHintMs: 0, currentDepth: 0, source: 'mate' });
        return {
          bestLine: null,
          score,
          depth: 0,
          source: 'mate',
          elapsedMs: 0,
        };
      }
    } catch {
      return null;
    }

    // 2. Instant local ECO book check (0 ms, deterministic)
    const pieces = countPieces(fen);
    const plyCount = opts?.plyCount ?? 0;
    if (plyCount <= 20 && pieces >= 24) {
      const ecoMove = getEcoBookMove(fen, { deterministic: true });
      if (ecoMove) {
        const score: EvalScore = { cp: 20, mate: null };
        const line: EngineLine = {
          rank: 1,
          depth: 0,
          score,
          evalText: formatEval(score),
          bestMoveUci: ecoMove.uci,
          bestMoveSan: ecoMove.san,
          pvUci: [ecoMove.uci],
          pvSan: [ecoMove.san],
        };
        const elapsedMs = Math.round(performance.now() - t0);
        this.updateDebug({ firstHintMs: elapsedMs, currentDepth: 0, source: 'book' });
        return {
          bestLine: line,
          score,
          depth: 0,
          source: 'book',
          openingLabel: `${ecoMove.eco}: ${ecoMove.name}`,
          elapsedMs,
        };
      }
    }

    // 3. Shared FEN cache check (unless user explicitly switched mode)
    if (!opts?.bypassCache) {
      const cached = analysisEngine.getCachedEval(fen);
      if (cached && cached.lines[0]) {
        const isSpecial = cached.source === 'tablebase' || cached.source === 'book';
        if (isSpecial || cached.depth >= cfg.maxDepth) {
          const src: HintSource =
            cached.source === 'tablebase'
              ? 'tablebase'
              : cached.source === 'book'
              ? 'book'
              : 'cache';
          this.updateDebug({
            firstHintMs: 0,
            currentDepth: cached.depth,
            source: src,
          });
          return {
            bestLine: cached.lines[0],
            score: cached.score,
            depth: cached.depth,
            source: src,
            tablebaseLabel: cached.tablebaseLabel,
            elapsedMs: 0,
          };
        }
        // Emit partial cached line immediately while Stockfish refines deeper
        opts?.onProgress?.({
          bestLine: cached.lines[0],
          score: cached.score,
          depth: cached.depth,
          source: 'cache',
        });
      }
    }

    // 4. Launch parallel 400ms external lookups (Syzygy / Lichess Book / Cloud Eval)
    // WITHOUT blocking Stockfish startup!
    let externalWinner: HintResult | null = null;

    const externalRace = (async (): Promise<HintResult | null> => {
      if (pieces <= 7) {
        const tb = await queryLichessTablebase(fen, { timeoutMs: 400 });
        if (tb && reqToken === this.hintRequestToken) {
          const turn = fen.split(' ')[1];
          const score: EvalScore =
            tb.category === 'win' || tb.category === 'maybe-win' || tb.category === 'cursed-win'
              ? { cp: turn === 'w' ? 900 : -900, mate: null }
              : tb.category === 'loss' || tb.category === 'maybe-loss'
              ? { cp: turn === 'w' ? -900 : 900, mate: null }
              : { cp: 0, mate: null };
          const line: EngineLine = {
            rank: 1,
            depth: 0,
            score,
            evalText: tb.labelRu,
            bestMoveUci: tb.uci,
            bestMoveSan: tb.san,
            pvUci: [tb.uci],
            pvSan: [tb.san],
          };
          const elapsedMs = Math.round(performance.now() - t0);
          analysisEngine.putCachedEval(fen, {
            lines: [line],
            score,
            bestMoveUci: tb.uci,
            bestMoveSan: tb.san,
            depth: 0,
            timeMs: elapsedMs,
            source: 'tablebase',
            tablebaseLabel: tb.labelRu,
          });
          return {
            bestLine: line,
            score,
            depth: 0,
            source: 'tablebase',
            tablebaseLabel: tb.labelRu,
            elapsedMs,
          };
        }
        return null;
      }

      if (plyCount <= 16 && pieces >= 24) {
        const book = await queryLichessOpeningBook(fen, { pickBest: true, timeoutMs: 400 });
        if (book && reqToken === this.hintRequestToken) {
          const score: EvalScore = { cp: 15, mate: null };
          const line: EngineLine = {
            rank: 1,
            depth: 0,
            score,
            evalText: formatEval(score),
            bestMoveUci: book.uci,
            bestMoveSan: book.san,
            pvUci: [book.uci],
            pvSan: [book.san],
          };
          return {
            bestLine: line,
            score,
            depth: 0,
            source: 'book',
            openingLabel: book.label,
            elapsedMs: Math.round(performance.now() - t0),
          };
        }
      }

      const cloud = await queryLichessCloudEval(fen);
      if (cloud && cloud.depth > 30 && reqToken === this.hintRequestToken) {
        const score: EvalScore = { cp: cloud.cp, mate: cloud.mate };
        const pvSan = uciToSingleSan(fen, cloud.pvUci, 8);
        const line: EngineLine = {
          rank: 1,
          depth: Math.min(cfg.maxDepth, cloud.depth),
          score,
          evalText: cloud.evalText,
          bestMoveUci: cloud.uci,
          bestMoveSan: cloud.san,
          pvUci: cloud.pvUci,
          pvSan,
        };
        if (this.activeSearch && this.activeSearch.fen === fen && !this.activeSearch.cancelled) {
          this.activeSearch.firstHintRecorded = true;
          const firstMs = Math.round(performance.now() - t0);
          this.updateDebug({ firstHintMs: firstMs, currentDepth: line.depth, source: 'cloud' });
          opts?.onProgress?.({
            bestLine: line,
            score,
            depth: line.depth,
            source: 'cloud',
          });
        }
        return {
          bestLine: line,
          score,
          depth: line.depth,
          source: 'cloud',
          elapsedMs: Math.round(performance.now() - t0),
        };
      }

      return null;
    })();

    // Ensure Worker is initialized (non-blocking async if already scheduled)
    const workerReadyPromise = this.ensureWorker();

    // If external Syzygy or Lichess Book answers BEFORE Stockfish finishes (or while loading!), return it fast
    const fastExternal = await Promise.race([
      externalRace,
      workerReadyPromise.then(() => null),
    ]);
    if (reqToken !== this.hintRequestToken) return null;
    if (fastExternal && (fastExternal.source === 'tablebase' || fastExternal.source === 'book')) {
      this.updateDebug({
        firstHintMs: fastExternal.elapsedMs,
        currentDepth: 0,
        source: fastExternal.source,
      });
      return fastExternal;
    }

    await workerReadyPromise;
    if (reqToken !== this.hintRequestToken) return null;

    // Check if external race resolved right as worker became ready
    externalRace.then((res) => {
      if (!res || reqToken !== this.hintRequestToken) return;
      if (res.source === 'tablebase' || res.source === 'book') {
        externalWinner = res;
        if (this.activeSearch && this.activeSearch.fen === fen && !this.activeSearch.cancelled) {
          this.activeSearch.cancelled = true;
          this.clearSearchTimer(this.activeSearch);
          this.worker?.postMessage('stop');
        }
      }
    }).catch(() => {});

    await this.waitForPendingStop();
    if (reqToken !== this.hintRequestToken) return null;
    const worker = this.worker;
    if (!worker) return null;

    const searchResult = await new Promise<HintResult | null>((resolve) => {
      const searchId = this.nextSearchId++;
      const s: ActiveHintSearch = {
        id: searchId,
        fen,
        maxDepth: cfg.maxDepth,
        maxTimeMs: cfg.maxTimeMs,
        startedAt: performance.now(),
        cancelled: false,
        bestLine: null,
        lastEmittedDepth: 0,
        lastEmittedMove: '',
        lastEmittedEval: '',
        firstHintRecorded: false,
        lastDepth: 0,
        onProgress: opts?.onProgress,
        resolve,
      };
      this.activeSearch = s;

      worker.postMessage(`position fen ${fen}`);
      worker.postMessage(`go depth ${cfg.maxDepth}`);

      s.stopTimer = window.setTimeout(() => {
        if (this.activeSearch === s && !s.cancelled) {
          this.worker?.postMessage('stop');
        }
      }, cfg.maxTimeMs);
    });

    if (externalWinner && (externalWinner as HintResult).source) {
      const winner = externalWinner as HintResult;
      this.updateDebug({
        firstHintMs: winner.elapsedMs,
        currentDepth: winner.depth,
        source: winner.source,
      });
      return winner;
    }

    if (reqToken !== this.hintRequestToken) return null;
    return searchResult;
  }
}

export const hintEngine = new HintEngine();

export function getHintCacheKey(fen: string, mode: HintTimeMode): string {
  return `${normalizeFenKey(fen)}|${mode}`;
}
