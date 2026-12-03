const JPEG_CACHE_NAME = 'aurora-generated-jpeg-v1';

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  let url;
  try {
    url = new URL(event.request.url);
  } catch {
    return;
  }
  if (
    url.origin === self.location.origin &&
    url.pathname.startsWith('/generated-jpeg/') &&
    url.pathname.endsWith('.jpg')
  ) {
    event.respondWith(
      caches.open(JPEG_CACHE_NAME).then((cache) =>
        cache.match(event.request).then((cached) => {
          if (cached) return cached;
          return new Response('', { status: 404, statusText: 'Not Found' });
        })
      )
    );
  }
});
