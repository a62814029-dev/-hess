const CACHE_NAME = 'chess-trainer-stockfish-v1';

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key.startsWith('chess-trainer-stockfish-') && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  const isStockfishAsset =
    url.origin === self.location.origin &&
    url.pathname.includes('/stockfish/') &&
    (url.pathname.endsWith('.wasm') || url.pathname.endsWith('.js') || url.pathname.endsWith('.nnue'));

  if (!isStockfishAsset) return;

  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(req);
      if (cached) return cached;

      const networkRes = await fetch(req);
      if (networkRes && networkRes.ok && networkRes.status === 200) {
        cache.put(req, networkRes.clone()).catch(() => {});
      }
      return networkRes;
    })
  );
});
