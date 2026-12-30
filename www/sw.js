const CACHE = 'maia-teleprompter-v0.2.0';
const ASSETS = [
  './',
  './index.html',
  './css/app.css',
  './js/app.js',
  './js/audio.js',
  './js/camera.js',
  './js/core.js',
  './js/i18n.js',
  './js/recorder.js',
  './js/recordings-db.js',
  './js/remote-control.js',
  './js/storage.js',
  './js/teleprompter.js',
  './libs/rnnoise.js',
  './libs/rnnoise.wasm',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

self.addEventListener('install', event =>
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS))),
);

self.addEventListener('activate', event =>
  event.waitUntil(
    caches
      .keys()
      .then(keys =>
        Promise.all(
          keys.filter(key => key.startsWith('maia-teleprompter-') && key !== CACHE).map(key => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  ),
);

self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin || !url.href.startsWith(self.registration.scope)) {
    return;
  }
  if (!ASSETS.some(asset => new URL(asset, self.registration.scope).href === url.href)) return;
  event.respondWith(
    caches.open(CACHE).then(async cache => {
      const hit = await cache.match(event.request);
      if (hit) return hit;
      return fetch(event.request);
    }),
  );
});
