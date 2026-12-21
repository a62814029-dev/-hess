import { Chess } from 'chess.js';
import type { EngineLine, EvalScore } from '../types/chess';
import { formatEval } from './classification';
import {
  computeDynamicMovetime,
  countPieces,
  type GamePhase,
  isObviousRecaptureOrCheckReply,
  queryLichessCloudEval,
  queryLichessOpeningBook,
  queryLichessTablebase,
} from './externalChessData';
import { getEcoBookMove } from '../data/ecoBook';
import { isMobileDevice } from '../utils/storage';
import {
  isStockfishAssetCached,
  loadCachedStockfishAsset,
  recordEngineLoadTime,
  warmFullNnueInBackground,
} from './stockfishAssetCache';

export type MoveSource =
  | 'stockfish'
  | 'book'
  | 'cloud'
  | 'tablebase'
  | 'forced'
  | 'ponderhit'
  | 'idle';

export interface EngineDebugSnapshot {
  engineLabel: string;
  engineLoadMs: number | null;
  threads: number;
  hashMb: number;
  crossOriginIsolated: boolean;
  ready: boolean;
  loading: boolean;
  source: MoveSource;
  sourceDetail: string;
  phase: GamePhase;
  pieces: number;
  depth: number;
  nps: number;
  timeMs: number;
  lastMoveUci: string;
  lastEvalText: string;
  tablebaseLabel: string;
  pondering: boolean;
}

interface SearchResult {
  bestMoveUci: string;
  lines: EngineLine[];
  depth: number;
  nps: number;
  elapsedMs: number;
  stopReason?: string;
}

interface DynamicStopConfig {
  targetMovetimeMs: number;
  criticalMaxMs: number;
  minDepth: number;
  obviousFast: boolean;
  earlyStopGapCp: number;
  earlyStopMinDepth: number;
  earlyStopStableDepths: number;
}

interface PendingSearch {
  id: number;
  fen: string;
  multiPV: number;
  startedAt: number;
  isPonder: boolean;
  predictedMoveUci?: string;
  hit: boolean;
  hitAt?: number;
  cancelled: boolean;
  stopSent: boolean;
  stopReason?: string;
  sourceOverride?: MoveSource;
  dynamicStop?: DynamicStopConfig;
  stopInterval?: number;
  // Early-stop & complexity tracking
  lastDepthTracked: number;
  lastBestMoveUci: string;
  stableDepths: number;
  lastEvalCp: number | null;
  extendedToCritical: boolean;
  onProgress?: (info: { lines: EngineLine[]; depth: number; nps: number; elapsedMs: number }) => void;
  resolve: (result: SearchResult) => void;
  reject: (err: Error) => void;
  linesMap: Map<number, EngineLine>;
  lastDepth: number;
  lastNps: number;
}

function pvUciToSan(fen: string, pvUci: string[]): string[] {
  const result: string[] = [];
  try {
    const game = new Chess(fen);
    for (const uci of pvUci) {
      if (uci.length < 4) break;
      const from = uci.slice(0, 2);
      const to = uci.slice(2, 4);
      const promotion = uci.length > 4 ? uci[4] : undefined;
      const moved = game.move({ from, to, promotion });
      if (!moved) break;
      result.push(moved.san);
    }
  } catch {
    // Return partial PV
  }
  return result;
}

function scoreToComparableCp(score: EvalScore): number {
  if (score.mate !== null) {
    const sign = score.mate >= 0 ? 1 : -1;
    return sign * (100000 - Math.min(999, Math.abs(score.mate)) * 100);
  }
  return score.cp;
}

export function levelToElo(level1To20: number): number {
  const clamped = Math.max(1, Math.min(20, Math.round(level1To20)));
  if (clamped === 20) return 3190;
  // Levels 1..19 smoothly mapped across 800..2800
  return Math.round(800 + ((clamped - 1) / 18) * 2000);
}

export function estimateBotElo(level1To20: number): number {
  const clamped = Math.max(1, Math.min(20, Math.round(level1To20)));
  if (clamped === 20) return 3200;
  return levelToElo(clamped);
}

export function getBotTitle(level1To20: number): string {
  if (level1To20 <= 3) return 'Новичок';
  if (level1To20 <= 7) return 'Любитель';
  if (level1To20 <= 11) return 'Клубный игрок';
  if (level1To20 <= 15) return 'Кандидат в мастера';
  if (level1To20 <= 19) return 'Мастер';
  return 'Полная сила';
}

const DEFAULT_START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

class StockfishEngine {
  private worker: Worker | null = null;
  private ready = false;
  private readyPromise: Promise<void> | null = null;
  private currentSearch: PendingSearch | null = null;
  private pendingStopPromise: Promise<void> | null = null;
  private resolvePendingStop: (() => void) | null = null;
  private nextSearchId = 1;
  private queue: Array<() => Promise<void>> = [];
  private busy = false;

  private lastMultiPV = 1;
  private lastLimitStrength: boolean | null = null;
  private lastElo: number | null = null;
  private hasPonderOption = false;
  private eloMin = 1320;
  private eloMax = 3190;

  private debugListeners = new Set<(snap: EngineDebugSnapshot) => void>();
  private debug: EngineDebugSnapshot = {
    engineLabel: 'Ожидание загрузки',
    engineLoadMs: null,
    threads: 1,
    hashMb: isMobileDevice() ? 64 : 128,
    crossOriginIsolated: typeof self !== 'undefined' && Boolean(self.crossOriginIsolated),
    ready: false,
    loading: false,
    source: 'idle',
    sourceDetail: '—',
    phase: 'opening',
    pieces: 32,
    depth: 0,
    nps: 0,
    timeMs: 0,
    lastMoveUci: '—',
    lastEvalText: '0.0',
    tablebaseLabel: '—',
    pondering: false,
  };

  public getDebugSnapshot(): EngineDebugSnapshot {
    return { ...this.debug };
  }

  public subscribeDebug(listener: (snap: EngineDebugSnapshot) => void): () => void {
    this.debugListeners.add(listener);
    listener(this.getDebugSnapshot());
    return () => {
      this.debugListeners.delete(listener);
    };
  }

  private updateDebug(patch: Partial<EngineDebugSnapshot>) {
    this.debug = { ...this.debug, ...patch };
    const snap = this.getDebugSnapshot();
    this.debugListeners.forEach((cb) => cb(snap));
  }

  private async initWorkerWithVariant(
    jsFile: string,
    wasmFile: string,
    label: string,
    threads: number,
    hashMb: number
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
      let ponderSupported = false;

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

      const timeout = window.setTimeout(() => {
        fail(new Error(`Таймаут загрузки ${label}`));
      }, 35000);

      try {
        // Multi-threaded pthreads work most reliably when main worker script uses HTTP URL + WASM blob hash
        const scriptBase = threads > 1 ? jsAsset.url : jsAsset.blobUrl;
        worker = new Worker(`${scriptBase}#${encodeURIComponent(wasmAsset.blobUrl)}`);
      } catch {
        try {
          worker = new Worker(`${jsAsset.url}#${encodeURIComponent(wasmAsset.blobUrl)}`);
        } catch (err) {
          fail(err instanceof Error ? err : new Error(`Не удалось создать Worker для ${label}`));
          return;
        }
      }

      worker.onmessage = (event: MessageEvent) => {
        const line = typeof event.data === 'string' ? event.data.trim() : '';
        if (!line) return;

        if (!settled) {
          const eloOpt = line.match(/option name UCI_Elo type spin .* min (\d+) max (\d+)/);
          if (eloOpt) {
            this.eloMin = Number(eloOpt[1]);
            this.eloMax = Number(eloOpt[2]);
          }
          if (line.startsWith('option name Ponder ')) {
            ponderSupported = true;
          }

          if (line === 'uciok') {
            uciOk = true;
            if (threads > 1) {
              worker!.postMessage(`setoption name Threads value ${threads}`);
            }
            worker!.postMessage(`setoption name Hash value ${hashMb}`);
            worker!.postMessage('setoption name Move Overhead value 30');
            worker!.postMessage('setoption name MultiPV value 1');
            if (ponderSupported) {
              worker!.postMessage('setoption name Ponder value true');
            }
            worker!.postMessage('isready');
          } else if (line === 'readyok' && uciOk) {
            settled = true;
            window.clearTimeout(timeout);
            const oldWorker = this.worker;
            this.worker = worker;
            this.ready = true;
            this.lastMultiPV = 1;
            this.lastLimitStrength = null;
            this.lastElo = null;
            this.hasPonderOption = ponderSupported;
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
              engineLabel: label,
              engineLoadMs: loadMs,
              threads,
              hashMb,
              ready: true,
              loading: false,
            });
            resolve();
          }
          return;
        }

        this.handleEngineLine(line);
      };

      worker.onerror = (err) => {
        const message = err.message || `Ошибка Worker (${label})`;
        if (!settled) {
          fail(new Error(message));
        } else if (this.currentSearch) {
          const pending = this.currentSearch;
          this.clearSearchTimers(pending);
          this.currentSearch = null;
          this.releasePendingStop();
          this.updateDebug({ pondering: false });
          pending.reject(new Error(message));
        }
      };

      worker.postMessage('uci');
    });
  }

  private ensureWorker(): Promise<void> {
    if (this.ready && this.worker) return Promise.resolve();
    if (this.readyPromise) return this.readyPromise;

    this.readyPromise = (async () => {
      const mobile = isMobileDevice();
      const hashMb = mobile ? 64 : 128;
      const canUseThreads =
        typeof self !== 'undefined' &&
        Boolean(self.crossOriginIsolated) &&
        typeof SharedArrayBuffer !== 'undefined';

      const baseThreads = canUseThreads
        ? Math.min(4, Math.max(1, (navigator.hardwareConcurrency || 2) - 1))
        : 1;
      const desiredThreads = mobile ? Math.min(2, baseThreads) : baseThreads;

      this.updateDebug({ loading: true, crossOriginIsolated: canUseThreads, hashMb });

      if (canUseThreads && desiredThreads > 1) {
        const mpCached = await isStockfishAssetCached('stockfish-19.wasm');
        if (mpCached) {
          try {
            await this.initWorkerWithVariant(
              'stockfish-19.js',
              'stockfish-19.wasm',
              'Stockfish 19 NNUE (MP)',
              desiredThreads,
              hashMb
            );
            return;
          } catch {
            // fallback below
          }
        }
      }

      const spCached = await isStockfishAssetCached('stockfish-19-single.wasm');
      if (spCached) {
        try {
          await this.initWorkerWithVariant(
            'stockfish-19-single.js',
            'stockfish-19-single.wasm',
            'Stockfish 19 NNUE (SP)',
            1,
            hashMb
          );
          return;
        } catch {
          // fallback below
        }
      }

      // Cold cache: start Lite immediately (1.8 MB) so bot plays within ~1s, and cache full NNUE in background
      try {
        await this.initWorkerWithVariant(
          'stockfish-19-lite-single.js',
          'stockfish-19-lite-single.wasm',
          'Stockfish 19 (Быстрый старт)',
          1,
          hashMb
        );
        warmFullNnueInBackground();
        return;
      } catch {
        // try full directly
      }

      const candidates: Array<{ js: string; wasm: string; label: string; threads: number }> = [];
      if (canUseThreads && desiredThreads > 1) {
        candidates.push({
          js: 'stockfish-19.js',
          wasm: 'stockfish-19.wasm',
          label: 'Stockfish 19 NNUE (MP)',
          threads: desiredThreads,
        });
      }
      candidates.push({
        js: 'stockfish-19-single.js',
        wasm: 'stockfish-19-single.wasm',
        label: 'Stockfish 19 NNUE (SP)',
        threads: 1,
      });

      let lastErr: Error | null = null;
      for (const c of candidates) {
        try {
          await this.initWorkerWithVariant(c.js, c.wasm, c.label, c.threads, hashMb);
          return;
        } catch (err) {
          lastErr = err instanceof Error ? err : new Error(String(err));
        }
      }

      this.updateDebug({ loading: false, ready: false, engineLabel: 'Ошибка загрузки' });
      this.readyPromise = null;
      throw lastErr || new Error('Не удалось запустить Stockfish');
    })();

    return this.readyPromise;
  }

  private clearSearchTimers(search: PendingSearch) {
    if (search.stopInterval !== undefined) {
      window.clearInterval(search.stopInterval);
      search.stopInterval = undefined;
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

  private sendStopForSearch(search: PendingSearch, reason: string) {
    if (search.stopSent || !this.worker || this.currentSearch !== search) return;
    search.stopSent = true;
    search.stopReason = reason;
    this.clearSearchTimers(search);
    this.worker.postMessage('stop');
  }

  private startDynamicStopMonitor(search: PendingSearch, cfg: DynamicStopConfig) {
    this.clearSearchTimers(search);
    search.dynamicStop = cfg;
    const hardCapMs = Math.max(cfg.criticalMaxMs + 1500, 4500);

    const check = () => {
      if (this.currentSearch !== search || search.stopSent || search.cancelled) {
        this.clearSearchTimers(search);
        return;
      }

      const refStart = search.isPonder && search.hitAt ? search.hitAt : search.startedAt;
      const elapsed = performance.now() - refStart;
      const depth = search.lastDepth;

      // Safety cap so slow phones never hang
      if (elapsed >= hardCapMs) {
        this.sendStopForSearch(search, 'лимит');
        return;
      }

      // Ponderhit with already sufficient depth returns almost immediately
      if (search.isPonder && search.hit && depth >= cfg.minDepth) {
        this.sendStopForSearch(search, 'ponderhit');
        return;
      }

      const line1 = search.linesMap.get(1);
      const line2 = search.linesMap.get(2);
      const gapCp =
        line1 && line2 && Math.abs(line1.depth - line2.depth) <= 1
          ? Math.abs(scoreToComparableCp(line1.score) - scoreToComparableCp(line2.score))
          : 0;

      // Fast obvious recapture / check reply: 200-400 ms
      if (
        cfg.obviousFast &&
        elapsed >= 200 &&
        depth >= cfg.minDepth &&
        ((gapCp > cfg.earlyStopGapCp && search.stableDepths >= 2) ||
          (elapsed >= 380 && search.stableDepths >= 3))
      ) {
        this.sendStopForSearch(search, 'очевидный ход');
        return;
      }

      // "Easy" move early stop: best move unchanged for 4 depths, depth >= 16, gap > 150 cp
      if (
        depth >= cfg.earlyStopMinDepth &&
        search.stableDepths >= cfg.earlyStopStableDepths &&
        gapCp > cfg.earlyStopGapCp
      ) {
        this.sendStopForSearch(search, `ранний стоп (+${Math.round(gapCp)} cp)`);
        return;
      }

      // Normal / extended movetime stop, respecting minimum depth floor
      const budget = search.extendedToCritical ? cfg.criticalMaxMs : cfg.targetMovetimeMs;
      if (elapsed >= budget && depth >= cfg.minDepth) {
        this.sendStopForSearch(
          search,
          search.extendedToCritical ? `продлён ${Math.round(budget)} мс` : `movetime ${Math.round(budget)} мс`
        );
      }
    };

    search.stopInterval = window.setInterval(check, 40);
    // Run immediately once (important for instant ponderhit completion)
    check();
  }

  private handleEngineLine(line: string) {
    const search = this.currentSearch;
    if (!search) return;

    if (line.startsWith('info ')) {
      const depthMatch = line.match(/\bdepth\s+(\d+)/);
      const npsMatch = line.match(/\bnps\s+(\d+)/);
      if (depthMatch) search.lastDepth = Math.max(search.lastDepth, Number(depthMatch[1]));
      if (npsMatch) search.lastNps = Number(npsMatch[1]);

      if (line.includes(' pv ') && !line.includes('lowerbound') && !line.includes('upperbound')) {
        const multipvMatch = line.match(/\bmultipv\s+(\d+)/);
        const cpMatch = line.match(/\bscore\s+cp\s+(-?\d+)/);
        const mateMatch = line.match(/\bscore\s+mate\s+(-?\d+)/);
        const pvMatch = line.match(/\bpv\s+(.+)$/);
        if (!pvMatch) return;

        const rank = multipvMatch ? Number(multipvMatch[1]) : 1;
        const depth = depthMatch ? Number(depthMatch[1]) : search.lastDepth || 1;
        const pvUci = pvMatch[1].trim().split(/\s+/).filter(Boolean);
        if (pvUci.length === 0) return;

        // Normalize strictly to WHITE's perspective
        const turn = search.fen.split(' ')[1];
        const flip = turn === 'b' ? -1 : 1;

        let score: EvalScore = { cp: 0, mate: null };
        if (mateMatch) {
          score = { cp: 0, mate: Number(mateMatch[1]) * flip };
        } else if (cpMatch) {
          score = { cp: Number(cpMatch[1]) * flip, mate: null };
        }

        const pvSan = pvUciToSan(search.fen, pvUci.slice(0, 8));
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

        const existing = search.linesMap.get(rank);
        if (!existing || depth >= existing.depth) {
          search.linesMap.set(rank, engineLine);
        }

        if (rank === 1 && depth > search.lastDepthTracked) {
          const curCp = scoreToComparableCp(score);
          if (search.lastBestMoveUci === engineLine.bestMoveUci) {
            search.stableDepths += 1;
          } else {
            search.stableDepths = 1;
            // Best move flipped at meaningful depth -> extend to critical budget
            if (search.lastBestMoveUci && depth >= 10) {
              search.extendedToCritical = true;
            }
          }
          // Eval jump >= 100 cp -> extend to critical budget
          if (search.lastEvalCp !== null && Math.abs(curCp - search.lastEvalCp) >= 100 && depth >= 8) {
            search.extendedToCritical = true;
          }
          search.lastDepthTracked = depth;
          search.lastBestMoveUci = engineLine.bestMoveUci;
          search.lastEvalCp = curCp;
        }

        const elapsedMs = Math.round(performance.now() - (search.hitAt ?? search.startedAt));
        const sortedLines = Array.from(search.linesMap.values()).sort((a, b) => a.rank - b.rank);
        if (search.onProgress) {
          search.onProgress({
            lines: sortedLines,
            depth: search.lastDepth,
            nps: search.lastNps,
            elapsedMs,
          });
        }
        // Don't overwrite last move's source while silently pondering in the background
        if (rank === 1 && (!search.isPonder || search.hit) && !search.cancelled) {
          this.updateDebug({
            source: search.sourceOverride ?? 'stockfish',
            depth: search.lastDepth,
            nps: search.lastNps,
            timeMs: elapsedMs,
            lastMoveUci: engineLine.bestMoveUci,
            lastEvalText: engineLine.evalText,
          });
        }
      }
      return;
    }

    if (line.startsWith('bestmove ')) {
      this.clearSearchTimers(search);
      const parts = line.split(/\s+/);
      const bestMoveUci = parts[1] && parts[1] !== '(none)' ? parts[1] : '';
      const lines = Array.from(search.linesMap.values()).sort((a, b) => a.rank - b.rank);
      const elapsedMs = Math.round(performance.now() - (search.hitAt ?? search.startedAt));
      this.currentSearch = null;
      this.releasePendingStop();

      if (search.isPonder) {
        this.updateDebug({ pondering: false });
      }

      if (!search.cancelled && (!search.isPonder || search.hit)) {
        this.updateDebug({
          source: search.sourceOverride ?? 'stockfish',
          ...(search.stopReason ? { sourceDetail: search.stopReason } : {}),
          depth: search.lastDepth,
          nps: search.lastNps,
          timeMs: elapsedMs,
          lastMoveUci: bestMoveUci || '—',
          lastEvalText: lines[0]?.evalText ?? this.debug.lastEvalText,
        });
      }

      search.resolve({
        bestMoveUci,
        lines,
        depth: search.lastDepth,
        nps: search.lastNps,
        elapsedMs,
        stopReason: search.stopReason,
      });
    }
  }

  private enqueue<T>(task: () => Promise<T>): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      this.queue.push(async () => {
        try {
          const res = await task();
          resolve(res);
        } catch (err) {
          reject(err);
        }
      });
      void this.drainQueue();
    });
  }

  private async drainQueue() {
    if (this.busy) return;
    this.busy = true;
    while (this.queue.length > 0) {
      const next = this.queue.shift();
      if (next) await next();
    }
    this.busy = false;
  }

  private async waitForPendingStop() {
    if (!this.pendingStopPromise) return;
    await Promise.race([
      this.pendingStopPromise,
      new Promise<void>((resolve) => window.setTimeout(resolve, 450)),
    ]);
  }

  public stopCurrent() {
    if (this.worker && this.currentSearch) {
      this.sendStopForSearch(this.currentSearch, 'остановлено');
    }
  }

  /**
   * Cancels an active background ponder cleanly so subsequent searches never receive stale bestmove output.
   */
  public stopPonder() {
    const search = this.currentSearch;
    if (!search || !search.isPonder || search.hit) return;
    if (search.cancelled) return;
    search.cancelled = true;
    this.clearSearchTimers(search);
    this.updateDebug({ pondering: false });
    if (!this.pendingStopPromise) {
      this.pendingStopPromise = new Promise<void>((resolve) => {
        this.resolvePendingStop = resolve;
      });
    }
    if (this.worker) {
      search.stopSent = true;
      this.worker.postMessage('stop');
    } else {
      this.currentSearch = null;
      this.releasePendingStop();
    }
  }

  public hasPonderHit(userMoveUci: string): boolean {
    if (!userMoveUci) return false;
    const s = this.currentSearch;
    return Boolean(
      s &&
        s.isPonder &&
        !s.cancelled &&
        !s.hit &&
        !s.stopSent &&
        s.predictedMoveUci === userMoveUci
    );
  }

  public clearQueue() {
    this.queue = [];
    if (this.currentSearch?.isPonder && !this.currentSearch.hit) {
      this.stopPonder();
    } else {
      this.stopCurrent();
    }
  }

  /**
   * Call strictly at the beginning of a new game so the hash table and engine state reset cleanly.
   */
  public async newGame(): Promise<void> {
    this.stopPonder();
    await this.enqueue(async () => {
      await this.ensureWorker();
      await this.waitForPendingStop();
      this.worker?.postMessage('ucinewgame');
      this.worker?.postMessage('isready');
      this.updateDebug({
        source: 'idle',
        sourceDetail: 'Новая партия',
        depth: 0,
        nps: 0,
        timeMs: 0,
        tablebaseLabel: '—',
        pondering: false,
      });
    });
  }

  private applyStrengthOptions(worker: Worker, fullStrength: boolean, level1To20: number) {
    if (fullStrength || level1To20 >= 20) {
      // Full strength: NO Skill Level downgrade, NO UCI_LimitStrength, NO random errors, NO depth cap
      if (this.lastLimitStrength !== false) {
        worker.postMessage('setoption name UCI_LimitStrength value false');
        this.lastLimitStrength = false;
      }
      this.lastElo = null;
      return;
    }

    // Weak levels (1..19): strictly UCI_Elo only
    const targetElo = levelToElo(level1To20);
    const clampedElo = Math.max(this.eloMin, Math.min(this.eloMax, targetElo));

    if (this.lastLimitStrength !== true) {
      worker.postMessage('setoption name UCI_LimitStrength value true');
      this.lastLimitStrength = true;
    }
    if (this.lastElo !== clampedElo) {
      worker.postMessage(`setoption name UCI_Elo value ${clampedElo}`);
      this.lastElo = clampedElo;
    }
  }

  /**
   * Starts pondering (`go ponder`) during the opponent's turn after bot's move.
   * `movesUci` must include the predicted opponent move as its final element.
   */
  public startPonder(opts: {
    predictedFen: string;
    predictedMoveUci: string;
    movesUci: string[];
    level1To20: number;
  }) {
    if (!this.ready || !this.worker) return;
    if (this.busy || this.currentSearch || this.queue.length > 0) return;

    try {
      const g = new Chess(opts.predictedFen);
      if (g.isGameOver()) return;
    } catch {
      return;
    }

    const worker = this.worker;
    const level = Math.max(1, Math.min(20, Math.round(opts.level1To20)));
    const multiPV = level === 20 ? 2 : 1;

    if (this.lastMultiPV !== multiPV) {
      worker.postMessage(`setoption name MultiPV value ${multiPV}`);
      this.lastMultiPV = multiPV;
    }
    this.applyStrengthOptions(worker, level === 20, level);

    const search: PendingSearch = {
      id: this.nextSearchId++,
      fen: opts.predictedFen,
      multiPV,
      startedAt: performance.now(),
      isPonder: true,
      predictedMoveUci: opts.predictedMoveUci,
      hit: false,
      cancelled: false,
      stopSent: false,
      lastDepthTracked: 0,
      lastBestMoveUci: '',
      stableDepths: 0,
      lastEvalCp: null,
      extendedToCritical: false,
      linesMap: new Map(),
      lastDepth: 0,
      lastNps: 0,
      resolve: () => {},
      reject: () => {},
    };

    this.currentSearch = search;
    this.updateDebug({ pondering: true });

    if (opts.movesUci.length > 0) {
      worker.postMessage(`position startpos moves ${opts.movesUci.join(' ')}`);
    } else {
      worker.postMessage(`position fen ${opts.predictedFen}`);
    }
    worker.postMessage(this.hasPonderOption ? 'go ponder' : 'go infinite');
  }

  private consumePonderHit(
    userMoveUci: string,
    dynamicCfg: DynamicStopConfig
  ): Promise<SearchResult> | null {
    if (!this.hasPonderHit(userMoveUci) || !this.currentSearch || !this.worker) {
      return null;
    }

    const search = this.currentSearch;
    search.hit = true;
    search.hitAt = performance.now();
    search.sourceOverride = 'ponderhit';

    return new Promise<SearchResult>((resolve, reject) => {
      search.resolve = resolve;
      search.reject = reject;

      this.updateDebug({
        source: 'ponderhit',
        sourceDetail: `ponderhit (глуб. ${search.lastDepth})`,
        pondering: false,
      });

      if (this.hasPonderOption) {
        this.worker!.postMessage('ponderhit');
      }

      if (search.lastDepth >= dynamicCfg.minDepth) {
        // Already reached good depth while player was thinking -> return almost immediately
        this.sendStopForSearch(search, `ponderhit (глуб. ${search.lastDepth})`);
      } else {
        this.startDynamicStopMonitor(search, dynamicCfg);
      }
    });
  }

  private runSearch(
    fen: string,
    opts: {
      startFen?: string;
      movesUci?: string[];
      depth?: number;
      movetime?: number;
      dynamicStop?: DynamicStopConfig;
      multiPV?: number;
      fullStrength?: boolean;
      level1To20?: number;
      sourceOverride?: MoveSource;
      onProgress?: PendingSearch['onProgress'];
    }
  ): Promise<SearchResult> {
    this.stopPonder();
    return this.enqueue(async () => {
      await this.ensureWorker();
      await this.waitForPendingStop();
      const worker = this.worker;
      if (!worker) throw new Error('Stockfish не инициализирован');

      const game = new Chess(fen);
      if (game.isGameOver()) {
        const turn = game.turn();
        return {
          bestMoveUci: '',
          depth: 0,
          nps: 0,
          elapsedMs: 0,
          lines: [
            {
              rank: 1,
              depth: 0,
              score: game.isCheckmate()
                ? { cp: turn === 'w' ? -1500 : 1500, mate: null }
                : { cp: 0, mate: null },
              evalText: game.isCheckmate() ? (turn === 'w' ? '0-1' : '1-0') : '0.0',
              bestMoveUci: '',
              bestMoveSan: '',
              pvUci: [],
              pvSan: [],
            },
          ],
        };
      }

      const multiPV = Math.max(1, Math.min(4, opts.multiPV ?? 1));
      if (this.lastMultiPV !== multiPV) {
        worker.postMessage(`setoption name MultiPV value ${multiPV}`);
        this.lastMultiPV = multiPV;
      }

      this.applyStrengthOptions(worker, Boolean(opts.fullStrength), opts.level1To20 ?? 20);

      return new Promise<SearchResult>((resolve, reject) => {
        const searchId = this.nextSearchId++;
        const search: PendingSearch = {
          id: searchId,
          fen,
          multiPV,
          startedAt: performance.now(),
          isPonder: false,
          hit: false,
          cancelled: false,
          stopSent: false,
          sourceOverride: opts.sourceOverride,
          lastDepthTracked: 0,
          lastBestMoveUci: '',
          stableDepths: 0,
          lastEvalCp: null,
          extendedToCritical: false,
          onProgress: opts.onProgress,
          resolve,
          reject,
          linesMap: new Map(),
          lastDepth: 0,
          lastNps: 0,
        };
        this.currentSearch = search;

        // Proper UCI position command with move history when available
        if (opts.movesUci && opts.movesUci.length > 0) {
          const base =
            opts.startFen && opts.startFen !== DEFAULT_START_FEN ? `fen ${opts.startFen}` : 'startpos';
          worker.postMessage(`position ${base} moves ${opts.movesUci.join(' ')}`);
        } else {
          worker.postMessage(`position fen ${fen}`);
        }

        if (opts.dynamicStop) {
          worker.postMessage('go infinite');
          this.startDynamicStopMonitor(search, opts.dynamicStop);
        } else if (opts.depth && !opts.movetime) {
          worker.postMessage(`go depth ${opts.depth}`);
        } else if (opts.movetime) {
          worker.postMessage(`go movetime ${opts.movetime}`);
        } else {
          worker.postMessage(`go depth ${opts.depth ?? 18}`);
        }
      });
    });
  }

  public async preload(): Promise<void> {
    await this.ensureWorker();
  }

  public async analyzePosition(
    fen: string,
    opts?: {
      depth?: number;
      movetime?: number;
      multiPV?: number;
      onProgress?: PendingSearch['onProgress'];
    }
  ): Promise<EngineLine[]> {
    const pieces = countPieces(fen);
    const phase: GamePhase = pieces < 14 ? 'endgame' : pieces >= 26 ? 'opening' : 'middlegame';
    this.updateDebug({ phase, pieces });

    const res = await this.runSearch(fen, {
      depth: opts?.depth,
      movetime: opts?.movetime,
      multiPV: opts?.multiPV ?? 1,
      fullStrength: true,
      level1To20: 20,
      onProgress: opts?.onProgress,
    });
    return res.lines;
  }

  /**
   * Computes a bot move strictly via:
   * 1. Forced single legal move
   * 2. Syzygy Tablebase (<= 7 pieces)
   * 3. Opening Book (first 12 plies; strongest by statistics at level 20)
   * 4. Lichess Cloud Eval (400 ms timeout, depth > 30)
   * 5. Ponderhit (if player played predicted move)
   * 6. Stockfish NNUE with dynamic budget, early stop & depth >= 14 floor
   */
  public async getBotMove(
    fen: string,
    level1To20: number,
    context?: {
      movesUci?: string[];
      lastMoveWasCapture?: boolean;
      evalDeltaCp?: number;
      remainingMs?: number;
      incrementMs?: number;
      lastUserMoveUci?: string;
    }
  ): Promise<{
    uci: string;
    source: MoveSource;
    pvUci?: string[];
    tablebaseLabel?: string;
    bookLabel?: string;
  }> {
    const level = Math.max(1, Math.min(20, Math.round(level1To20)));
    const plyCount = context?.movesUci?.length ?? 0;
    const pieces = countPieces(fen);
    const mobile = isMobileDevice();

    // 1. Forced single legal move: play immediately with zero search
    try {
      const checkGame = new Chess(fen);
      const legalMoves = checkGame.moves({ verbose: true });
      if (legalMoves.length === 1) {
        this.stopPonder();
        const m = legalMoves[0];
        const uci = `${m.from}${m.to}${m.promotion || ''}`;
        this.updateDebug({
          source: 'forced',
          sourceDetail: 'Единственный легальный ход',
          phase: pieces < 14 ? 'endgame' : plyCount <= 12 ? 'opening' : 'middlegame',
          pieces,
          depth: 0,
          nps: 0,
          timeMs: 0,
          lastMoveUci: uci,
          tablebaseLabel: '—',
        });
        return { uci, source: 'forced' };
      }
      if (legalMoves.length === 0) {
        this.stopPonder();
        return { uci: '', source: 'forced' };
      }
    } catch {
      // fall through to normal flow
    }

    // Check if player hit an active ponder move right away
    const timing = computeDynamicMovetime({
      fen,
      plyCount,
      lastMoveWasCapture: context?.lastMoveWasCapture,
      evalDeltaCp: context?.evalDeltaCp,
      remainingMs: context?.remainingMs,
      incrementMs: context?.incrementMs,
      isMobile: mobile,
    });

    const obviousFast = isObviousRecaptureOrCheckReply(fen, context?.lastMoveWasCapture);
    const dynamicCfg: DynamicStopConfig = {
      targetMovetimeMs: timing.movetime,
      criticalMaxMs: timing.criticalMaxMs,
      minDepth: 14,
      obviousFast,
      earlyStopGapCp: 150,
      earlyStopMinDepth: 16,
      earlyStopStableDepths: 4,
    };

    // 2. Syzygy Tablebase (<= 7 pieces, strict 400ms timeout)
    if (pieces <= 7) {
      const t0 = performance.now();
      const tb = await queryLichessTablebase(fen, { timeoutMs: 400 });
      if (
        tb &&
        (tb.category === 'win' ||
          tb.category === 'maybe-win' ||
          tb.category === 'cursed-win' ||
          tb.category === 'draw' ||
          tb.category === 'blessed-loss' ||
          level >= 15)
      ) {
        this.stopPonder();
        this.updateDebug({
          source: 'tablebase',
          sourceDetail: `Syzygy (${tb.category})`,
          phase: 'endgame',
          pieces,
          depth: 0,
          nps: 0,
          timeMs: Math.round(performance.now() - t0),
          lastMoveUci: tb.uci,
          lastEvalText: tb.labelRu,
          tablebaseLabel: tb.labelRu,
        });
        return { uci: tb.uci, source: 'tablebase', tablebaseLabel: tb.labelRu };
      }
    }

    // 3. Opening book (first 12 plies, 400ms timeout): Lichess Masters Explorer -> local ECO database
    if (plyCount <= 12) {
      const t0 = performance.now();
      const lichessBook = await queryLichessOpeningBook(fen, { pickBest: level === 20, timeoutMs: 400 });
      if (lichessBook) {
        this.stopPonder();
        this.updateDebug({
          source: 'book',
          sourceDetail: lichessBook.label || 'Lichess Masters',
          phase: 'opening',
          pieces,
          depth: 0,
          nps: 0,
          timeMs: Math.round(performance.now() - t0),
          lastMoveUci: lichessBook.uci,
          lastEvalText: 'Теория',
          tablebaseLabel: '—',
        });
        return { uci: lichessBook.uci, source: 'book', bookLabel: lichessBook.label };
      }

      const ecoMove = getEcoBookMove(fen);
      if (ecoMove) {
        this.stopPonder();
        this.updateDebug({
          source: 'book',
          sourceDetail: `${ecoMove.eco}: ${ecoMove.name}`,
          phase: 'opening',
          pieces,
          depth: 0,
          nps: 0,
          timeMs: Math.round(performance.now() - t0),
          lastMoveUci: ecoMove.uci,
          lastEvalText: 'Теория',
          tablebaseLabel: '—',
        });
        return { uci: ecoMove.uci, source: 'book', bookLabel: `${ecoMove.eco}: ${ecoMove.name}` };
      }
    }

    // 4. Active ponder hit (skip cloud latency when we already have deep engine analysis)
    const userMoveUci = context?.lastUserMoveUci ?? '';
    const ponderPromise = userMoveUci ? this.consumePonderHit(userMoveUci, dynamicCfg) : null;
    if (ponderPromise) {
      this.updateDebug({ phase: timing.phase, pieces: timing.pieces, tablebaseLabel: '—' });
      const res = await ponderPromise;
      if (res.bestMoveUci) {
        return {
          uci: res.bestMoveUci,
          source: 'ponderhit',
          pvUci: res.lines[0]?.pvUci,
        };
      }
    }

    // 5. Lichess Cloud Eval (400 ms timeout; use immediately if depth > 30)
    if (level >= 16) {
      const t0 = performance.now();
      const cloud = await queryLichessCloudEval(fen);
      if (cloud && cloud.depth > 30) {
        this.stopPonder();
        this.updateDebug({
          source: 'cloud',
          sourceDetail: `Lichess Cloud (глуб. ${cloud.depth})`,
          phase: timing.phase,
          pieces: timing.pieces,
          depth: cloud.depth,
          nps: 0,
          timeMs: Math.round(performance.now() - t0),
          lastMoveUci: cloud.uci,
          lastEvalText: cloud.evalText,
          tablebaseLabel: '—',
        });
        return {
          uci: cloud.uci,
          source: 'cloud',
          pvUci: cloud.pvUci,
        };
      }
    }

    // 6. Stockfish NNUE with dynamic budget
    this.updateDebug({
      source: 'stockfish',
      sourceDetail: timing.sharpBonus
        ? `movetime ${timing.movetime} мс (острая)`
        : `movetime ${timing.movetime} мс`,
      phase: timing.phase,
      pieces: timing.pieces,
      tablebaseLabel: '—',
    });

    const isFullStrength = level === 20;
    const res = await this.runSearch(fen, {
      movesUci: context?.movesUci,
      movetime: isFullStrength ? undefined : timing.movetime,
      dynamicStop: isFullStrength ? dynamicCfg : undefined,
      multiPV: isFullStrength ? 2 : 1,
      fullStrength: isFullStrength,
      level1To20: level,
      sourceOverride: 'stockfish',
    });

    if (res.bestMoveUci) {
      return {
        uci: res.bestMoveUci,
        source: 'stockfish',
        pvUci: res.lines[0]?.pvUci,
      };
    }

    const game = new Chess(fen);
    const legal = game.moves({ verbose: true });
    if (legal.length === 0) return { uci: '', source: 'stockfish' };
    return { uci: `${legal[0].from}${legal[0].to}${legal[0].promotion || ''}`, source: 'stockfish' };
  }
}

export const stockfishEngine = new StockfishEngine();
