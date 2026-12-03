const prefix = 'my-training-' + self.registration.scope + '-';
const cacheName = prefix + 'v3';
const files = ['./', './index.html', './app.mjs', './model.mjs', './store.mjs', './backup.mjs', './guides.mjs',
  './style.css', './manifest.webmanifest', './icon-192.png', './icon-512.png'];
const assets = new Set(files.map(file => new URL(file, self.registration.scope).href));

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(files.map(file => new Request(file,{cache:'reload'})))));
});
self.addEventListener('message', event => {
  if (event.data === 'activate') event.waitUntil(self.skipWaiting());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith(prefix) && name !== cacheName).map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (!url.href.startsWith(self.registration.scope)) return;
  if (request.mode === 'navigate' && [new URL('./',self.registration.scope).pathname,
    new URL('./index.html',self.registration.scope).pathname].includes(url.pathname)) {
    event.respondWith(caches.open(cacheName).then(cache => cache.match('./index.html')).then(response => response || fetch(request)));
  } else if (assets.has(url.href)) {
    event.respondWith(caches.open(cacheName).then(cache => cache.match(request)).then(response => response || fetch(request)));
  }
});
