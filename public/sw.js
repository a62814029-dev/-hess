const CACHE_NAME = 'chess-trainer-v4';

const SHELL_PATHS = [
  './',
  './index.html',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
  './favicon-32.png',
];

function resolveFromScope(relPath) {
  return new URL(relPath, self.registration.scope).href;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      const urls = SHELL_PATHS.map(resolveFromScope);
      await Promise.allSettled(
        urls.map(async (url) => {
          try {
            const response = await fetch(url, { cache: 'reload' });
            if (response && response.ok) {
              await cache.put(url, response);
            }
          } catch {
            // Do not fail SW install if a single asset cannot be fetched
          }
        })
      );
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
      )
      .then(() => self.clients.claim())
  );
});

function isStaticCacheableAsset(request, url) {
  if (request.destination === 'script' || request.destination === 'style' || request.destination === 'font' || request.destination === 'image') {
    return true;
  }
  const pathname = url.pathname.toLowerCase();
  return (
    pathname.endsWith('.js') ||
    pathname.endsWith('.mjs') ||
    pathname.endsWith('.css') ||
    pathname.endsWith('.wasm') ||
    pathname.endsWith('.woff') ||
    pathname.endsWith('.woff2') ||
    pathname.endsWith('.ttf') ||
    pathname.endsWith('.png') ||
    pathname.endsWith('.svg') ||
    pathname.endsWith('.json') ||
    pathname.includes('/stockfish/')
  );
}

self.addEventListener('fetch', (event) => {
  const { request } = event;

  // Non-GET requests bypass SW completely
  if (request.method !== 'GET') return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  // Bypass /api/ requests completely (straight to network)
  if (url.pathname.includes('/api/')) return;

  // Skip unsupported schemes (e.g. chrome-extension://)
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  // Never cache Vite dev-server unhashed modules so code updates always appear immediately
  const p = url.pathname;
  if (
    p.startsWith('/src/') ||
    p.startsWith('/@vite/') ||
    p.startsWith('/@fs/') ||
    p.startsWith('/@id/') ||
    p === '/@react-refresh' ||
    p.includes('/node_modules/.vite/') ||
    p.endsWith('.ts') ||
    p.endsWith('.tsx') ||
    p.endsWith('.jsx')
  ) {
    return;
  }

  const isNavigation =
    request.mode === 'navigate' ||
    (request.headers.get('accept') || '').includes('text/html');

  // Navigation (HTML): network-first, fallback to cached ./index.html via scope
  if (isNavigation) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok && url.origin === self.location.origin) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(resolveFromScope('./index.html'), copy)).catch(() => {});
          }
          return response;
        })
        .catch(async () => {
          const cache = await caches.open(CACHE_NAME);
          const fallback = await cache.match(resolveFromScope('./index.html'));
          if (fallback) return fallback;
          return cache.match(resolveFromScope('./'));
        })
    );
    return;
  }

  // Static assets (js, css, wasm, fonts, stockfish, icons): cache-first, then network + cache write
  if (isStaticCacheableAsset(request, url)) {
    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;
        try {
          const response = await fetch(request);
          if (response && response.ok && (response.type === 'basic' || response.type === 'cors')) {
            cache.put(request, response.clone()).catch(() => {});
          }
          return response;
        } catch (err) {
          throw err;
        }
      })
    );
  }
});
