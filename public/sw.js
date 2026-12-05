// Limpa o cache antigo e remove o Service Worker para evitar interferência em rotas/downloads
self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      try {
        await caches.delete('aurora-generated-jpeg-v1');
      } catch {}
      try {
        await self.registration.unregister();
      } catch {}
    })()
  );
});
