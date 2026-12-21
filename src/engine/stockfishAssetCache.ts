export interface AssetLoadMetrics {
  nnueLoadMs: number | null;
  nnueSource: 'cache' | 'network' | 'idle';
  nnueDownloading: boolean;
  nnueProgressPct: number;
  nnueReady: boolean;
  lastEngineLoadMs: number | null;
}

export interface LoadedStockfishAsset {
  url: string;
  blobUrl: string;
  source: 'cache' | 'network';
  loadMs: number;
}

const CACHE_NAME = 'chess-trainer-stockfish-v1';
const IDB_NAME = 'chess_trainer_engine_cache_v1';
const IDB_STORE = 'assets';

const KNOWN_WASM_SIZES: Record<string, number> = {
  'stockfish-19-single.wasm': 99169054,
  'stockfish-19.wasm': 99076105,
  'stockfish-19-lite-single.wasm': 1845971,
  'stockfish-19-lite.wasm': 1697617,
};

const blobUrlCache = new Map<string, { blobUrl: string; source: 'cache' | 'network' }>();
const inFlightLoads = new Map<string, Promise<LoadedStockfishAsset>>();

const listeners = new Set<(m: AssetLoadMetrics) => void>();
let metrics: AssetLoadMetrics = {
  nnueLoadMs: null,
  nnueSource: 'idle',
  nnueDownloading: false,
  nnueProgressPct: 0,
  nnueReady: false,
  lastEngineLoadMs: null,
};

function updateMetrics(patch: Partial<AssetLoadMetrics>) {
  metrics = { ...metrics, ...patch };
  const snap = { ...metrics };
  listeners.forEach((cb) => cb(snap));
}

export function getAssetMetrics(): AssetLoadMetrics {
  return { ...metrics };
}

export function subscribeAssetMetrics(cb: (m: AssetLoadMetrics) => void): () => void {
  listeners.add(cb);
  cb({ ...metrics });
  return () => {
    listeners.delete(cb);
  };
}

export function recordEngineLoadTime(ms: number) {
  updateMetrics({ lastEngineLoadMs: Math.round(ms) });
}

export function resolveStockfishUrl(file: string): string {
  const base = import.meta.env.BASE_URL || './';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  const relative = `${normalizedBase}stockfish/${file}`;
  if (typeof window !== 'undefined' && window.location?.href) {
    return new URL(relative, window.location.href).href;
  }
  return relative;
}

function getMimeType(file: string): string {
  if (file.endsWith('.wasm')) return 'application/wasm';
  if (file.endsWith('.js')) return 'text/javascript';
  return 'application/octet-stream';
}

function openAssetDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function readFromIndexedDb(key: string): Promise<ArrayBuffer | null> {
  const db = await openAssetDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(key);
      req.onsuccess = () => {
        const val = req.result;
        if (val instanceof ArrayBuffer) resolve(val);
        else if (val instanceof Blob) val.arrayBuffer().then(resolve).catch(() => resolve(null));
        else resolve(null);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function writeToIndexedDb(key: string, buffer: ArrayBuffer): Promise<void> {
  const db = await openAssetDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      store.put(buffer, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function hasInIndexedDb(key: string): Promise<boolean> {
  const db = await openAssetDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.count(key);
      req.onsuccess = () => resolve((req.result ?? 0) > 0);
      req.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

async function readFromCacheApi(url: string): Promise<ArrayBuffer | null> {
  if (typeof caches === 'undefined') return null;
  try {
    const cache = await caches.open(CACHE_NAME);
    const match = await cache.match(url);
    if (!match || !match.ok) return null;
    return await match.arrayBuffer();
  } catch {
    return null;
  }
}

async function writeToCacheApi(url: string, buffer: ArrayBuffer, mimeType: string): Promise<void> {
  if (typeof caches === 'undefined') return;
  try {
    const cache = await caches.open(CACHE_NAME);
    const res = new Response(buffer, {
      status: 200,
      headers: {
        'Content-Type': mimeType,
        'Content-Length': String(buffer.byteLength),
      },
    });
    await cache.put(url, res);
  } catch {
    // Cache quota exceeded or unavailable; IndexedDB fallback still works
  }
}

export async function isStockfishAssetCached(fileName: string): Promise<boolean> {
  const url = resolveStockfishUrl(fileName);
  if (blobUrlCache.has(url)) return true;

  if (typeof caches !== 'undefined') {
    try {
      const cache = await caches.open(CACHE_NAME);
      const match = await cache.match(url);
      if (match && match.ok) return true;
    } catch {
      // ignore
    }
  }

  return hasInIndexedDb(fileName);
}

/**
 * Loads a Stockfish asset (.js or .wasm containing embedded NNUE) from memory, Cache API,
 * or IndexedDB before falling back to streaming network download + persistent caching.
 */
export async function loadCachedStockfishAsset(
  fileName: string,
  onProgress?: (pct: number) => void
): Promise<LoadedStockfishAsset> {
  const url = resolveStockfishUrl(fileName);
  const mimeType = getMimeType(fileName);
  const isWasm = fileName.endsWith('.wasm');
  const isFullNnue = fileName === 'stockfish-19-single.wasm' || fileName === 'stockfish-19.wasm';

  const mem = blobUrlCache.get(url);
  if (mem) {
    onProgress?.(100);
    return { url, blobUrl: mem.blobUrl, source: 'cache', loadMs: 0 };
  }

  const existing = inFlightLoads.get(url);
  if (existing) {
    return existing;
  }

  const task = (async (): Promise<LoadedStockfishAsset> => {
    const t0 = performance.now();

    // 1. Try Cache API
    let buffer = await readFromCacheApi(url);
    let source: 'cache' | 'network' = 'cache';

    // 2. Try IndexedDB
    if (!buffer) {
      buffer = await readFromIndexedDb(fileName);
      if (buffer) {
        void writeToCacheApi(url, buffer, mimeType);
      }
    }

    // 3. Fetch over network with streaming progress & persist to Cache API + IndexedDB
    if (!buffer) {
      source = 'network';
      if (isWasm) {
        updateMetrics({
          nnueDownloading: true,
          nnueProgressPct: 2,
          nnueSource: 'network',
        });
      }

      const res = await fetch(url, { credentials: 'same-origin' });
      if (!res.ok) {
        if (isWasm) updateMetrics({ nnueDownloading: false });
        throw new Error(`HTTP ${res.status} при загрузке ${fileName}`);
      }

      const headerLen = Number(res.headers.get('content-length') || 0);
      const totalBytes = headerLen > 0 ? headerLen : KNOWN_WASM_SIZES[fileName] || 0;

      if (res.body && totalBytes > 0) {
        const reader = res.body.getReader();
        const chunks: Uint8Array[] = [];
        let received = 0;

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value) {
            chunks.push(value);
            received += value.byteLength;
            const pct = Math.min(99, Math.max(1, Math.round((received / totalBytes) * 100)));
            onProgress?.(pct);
            if (isWasm) {
              updateMetrics({ nnueProgressPct: pct });
            }
          }
        }

        const merged = new Uint8Array(received);
        let offset = 0;
        for (const chunk of chunks) {
          merged.set(chunk, offset);
          offset += chunk.byteLength;
        }
        buffer = merged.buffer;
      } else {
        buffer = await res.arrayBuffer();
      }

      // Persist asynchronously so we don't block Worker creation
      const copyForCache = buffer.slice(0);
      void writeToCacheApi(url, copyForCache, mimeType);
      void writeToIndexedDb(fileName, copyForCache);
    }

    onProgress?.(100);
    const loadMs = Math.round(performance.now() - t0);
    const blob = new Blob([buffer], { type: mimeType });
    const blobUrl = URL.createObjectURL(blob);
    blobUrlCache.set(url, { blobUrl, source });

    if (isWasm) {
      updateMetrics({
        nnueLoadMs: loadMs,
        nnueSource: source,
        nnueDownloading: false,
        nnueProgressPct: 100,
        nnueReady: isFullNnue || metrics.nnueReady,
      });
    }

    return { url, blobUrl, source, loadMs };
  })();

  inFlightLoads.set(url, task);
  try {
    return await task;
  } finally {
    inFlightLoads.delete(url);
  }
}

let bgUpgradeStarted = false;

/**
 * Downloads & caches full Stockfish 19 NNUE (SP) in the background after initial warm-up
 * so repeat visits load from disk immediately and cold visits upgrade seamlessly once ready.
 */
export function warmFullNnueInBackground(onReady?: () => void) {
  if (bgUpgradeStarted) return;
  bgUpgradeStarted = true;

  const start = async () => {
    try {
      await Promise.all([
        loadCachedStockfishAsset('stockfish-19-single.js'),
        loadCachedStockfishAsset('stockfish-19-single.wasm'),
      ]);
      onReady?.();
    } catch {
      bgUpgradeStarted = false;
    }
  };

  if (typeof window !== 'undefined' && typeof window.requestIdleCallback === 'function') {
    window.requestIdleCallback(() => void start(), { timeout: 600 });
  } else {
    globalThis.setTimeout(() => void start(), 120);
  }
}
