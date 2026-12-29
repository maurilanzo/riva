// Only the application shell belongs here. Video URLs and credentials never enter this cache.
const prefix = 'riva-shell-' + self.registration.scope + '-';
const version = prefix + '6';
const assets = [
  './','index.html','app.js','style.css','download.js','icon.png','manifest.webmanifest',
  'hls.min.js','mediabunny.min.mjs','core/catalog.js','core/media.js','core/options.js',
  'riva.svg','core/viewer.js','core/subtitles.js','core/library.js','core/queue.js','playlist/','playlist/index.html','playlist/playlist.js?v=5',
  'playlist/preferito.txt?v=5'
].map(path => new URL(path,self.registration.scope).href);
self.addEventListener('install', event => {
  event.waitUntil(caches.open(version).then(cache => cache.addAll(assets)));
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(prefix) && key !== version) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || !assets.includes(event.request.url)) return;
  event.respondWith(caches.open(version).then(async cache =>
    (await cache.match(event.request)) || fetch(event.request)));
});
