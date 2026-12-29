const SHELL_CACHE = 'acilora-shell-v2';
const RUNTIME_CACHE = 'acilora-runtime-v2';

const PRECACHE_URLS = [
  '/',
  '/manifest.webmanifest',
  '/acilora-icon.svg',
  '/icon-192.png',
  '/icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .catch(() => {})
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter(
              (k) =>
                k.startsWith('acilora-') && k !== SHELL_CACHE && k !== RUNTIME_CACHE
            )
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

function shouldBypass(url, req) {
  if (req.method !== 'GET') return true;
  if (url.origin !== self.location.origin) return true;
  if (req.headers.has('range')) return true;
  const p = url.pathname;
  if (
    p.startsWith('/videos/') ||
    p.startsWith('/cdn/videos/') ||
    p.startsWith('/cdn/audio/') ||
    /\.(?:mp4|webm|mov|m4v|m4a|mp3|wav|ogg)$/i.test(p)
  ) {
    return true;
  }
  if (
    p.startsWith('/yonetim-paneli') ||
    p.startsWith('/admin') ||
    p.startsWith('/api/auth/') ||
    p.startsWith('/api/cdn/upload') ||
    p.startsWith('/api/admin/') ||
    p.startsWith('/api/analytics/')
  ) {
    return true;
  }
  return false;
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (shouldBypass(url, req)) return;

  // Live CMS state: network-first with cached offline fallback
  if (url.pathname === '/api/state') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const clone = res.clone();
            caches.open(RUNTIME_CACHE).then((c) => c.put(req, clone)).catch(() => {});
          }
          return res;
        })
        .catch(() =>
          caches.match(req).then(
            (cached) =>
              cached ||
              new Response(JSON.stringify({ empty: true, offline: true }), {
                headers: { 'Content-Type': 'application/json' },
              })
          )
        )
    );
    return;
  }

  // SPA Navigation: network-first, fall back to cached shell '/'
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const clone = res.clone();
            caches.open(SHELL_CACHE).then((c) => c.put('/', clone)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match('/').then((cached) => cached || Response.error()))
    );
    return;
  }

  // Static app bundles, posters, icons: cache-first with background refresh
  const isStaticAsset =
    url.pathname.startsWith('/assets/') ||
    url.pathname.startsWith('/images/') ||
    url.pathname.startsWith('/cdn/images/') ||
    /\.(?:svg|png|webp|css|js|webmanifest)$/i.test(url.pathname);

  if (isStaticAsset) {
    event.respondWith(
      caches.open(RUNTIME_CACHE).then((cache) =>
        cache.match(req).then((cached) => {
          const networkFetch = fetch(req)
            .then((res) => {
              if (res.ok) {
                cache.put(req, res.clone()).catch(() => {});
              }
              return res;
            })
            .catch(() => cached);

          return cached || networkFetch;
        })
      )
    );
  }
});
