const CACHE_NAME = 'rotina2026-v2';
const ASSETS = [
  '.',
  'index.html',
  'style.css',
  'app.js',
  'manifest.json',
  'icons/icon.svg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(ASSETS.map(path => new Request(path, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter(k => /^rotina2026-v\d+$/.test(k) && k !== CACHE_NAME).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  url.search = '';
  url.hash = ''; // o app navega por #tela: sem isto a página não sai do cache quando está offline
  if (!ASSETS.some(path => new URL(path, self.registration.scope).href === url.href)) return;
  event.respondWith((async () => {
    let response;
    try {
      response = await fetch(event.request, { cache: 'no-cache' });
    } catch (error) {
      const cached = await caches.match(url.href, { cacheName: CACHE_NAME });
      if (cached) return cached;
      throw error;
    }
    if (response.ok) {
      try {
        const cache = await caches.open(CACHE_NAME);
        await cache.put(url.href, response.clone());
      } catch (error) { console.warn('Falha ao atualizar cache', error); }
    } else {
      return await caches.match(url.href, { cacheName: CACHE_NAME }).catch(() => null) || response;
    }
    return response;
  })());
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window' }).then((clientsArr) => {
      if (clientsArr.length) return clientsArr[0].focus();
      return self.clients.openWindow('.');
    })
  );
});
