const CACHE = 'mercado-v6';
const FILES = ['./', './index.html', './app.css', './app.js', './logic.js', './catalog.js',
  './manifest.webmanifest', './icon-180.png', './icon-512.png'];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(FILES.map(url => new Request(url, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('mercado-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Cópia guardada primeiro (abre na hora, mesmo com sinal fraco); a rede atualiza
// a cópia em segundo plano, e a versão nova aparece na abertura seguinte.
self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  const cached = caches.match(request, { ignoreSearch: true });
  const fresh = cached.then(() => fetch(request)).then(async response => {
    if (response.ok) await (await caches.open(CACHE)).put(request, response.clone());
    return response;
  });
  event.waitUntil(fresh.catch(() => {}));
  event.respondWith(cached.then(copy => copy ?? fresh));
});
