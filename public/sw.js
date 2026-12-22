// Cache only the public cover and immutable, same-origin app resources.
// Never intercept API, auth, RSC, picture blobs, downloads or POSTs.
const version = 'deka-shell-1';
const publicFiles = ['/twilight.webp', '/manifest.webmanifest', '/deka-192.png', '/deka-512.png'];
function allowed(url) {
  return (
    url.origin === self.location.origin &&
    (publicFiles.includes(url.pathname) ||
      (url.pathname.startsWith('/_next/static/') && /\.(js|css|woff2)$/.test(url.pathname)))
  );
}
self.addEventListener('install', (event) =>
  event.waitUntil(
    (async () => {
      const store = await caches.open(version);
      const response = await fetch('/', { credentials: 'omit', cache: 'no-store' });
      if (
        response.ok &&
        !response.redirected &&
        response.headers.get('content-type')?.includes('text/html')
      )
        await store.put('/', response);
      await Promise.allSettled(publicFiles.map((url) => store.add(url)));
      await self.skipWaiting();
    })(),
  ),
);
self.addEventListener('activate', (event) =>
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys())
        if (name.startsWith('deka-shell-') && name !== version) await caches.delete(name);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener('message', (event) => {
  if (event.data?.type !== 'assets' || !Array.isArray(event.data.urls)) return;
  event.waitUntil(
    (async () => {
      const store = await caches.open(version);
      for (const item of event.data.urls.slice(0, 100)) {
        const url = new URL(item, self.location.origin);
        if (!allowed(url) || (await store.match(url))) continue;
        try {
          const result = await fetch(url, { credentials: 'same-origin' });
          if (result.ok && !result.redirected) await store.put(url, result);
        } catch {}
      }
    })(),
  );
});
self.addEventListener('fetch', (event) => {
  const req = event.request,
    url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  if (req.mode === 'navigate' && url.pathname === '/' && !url.search) {
    event.respondWith(
      (async () => {
        const store = await caches.open(version);
        try {
          const r = await fetch(req);
          if (r.ok && !r.redirected && r.headers.get('content-type')?.includes('text/html'))
            await store.put('/', r.clone());
          return r;
        } catch {
          return (await store.match('/')) || Response.error();
        }
      })(),
    );
    return;
  }
  if (!allowed(url) || req.headers.has('range')) return;
  event.respondWith(
    (async () => {
      const store = await caches.open(version),
        cached = await store.match(req);
      if (cached) return cached;
      const result = await fetch(req);
      if (result.ok && !result.redirected) await store.put(req, result.clone());
      return result;
    })(),
  );
});
