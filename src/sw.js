/**
 * Offline support. The build fills in the two constants (see vite.config.ts).
 *
 * Every file is stored on the first visit and served from the tablet after that,
 * so the game starts at once with or without a network. A new version downloads
 * in the background and appears the next time the game is opened, never mid-round.
 */
const VERSION = '__VERSION__';
const FILES = ['__FILES__'];

// Other sites on this github.io address share the same cache storage, so keep to our own names.
const PREFIX = 'math-facts-';
const CACHE = PREFIX + VERSION;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      // 'reload' skips the browser's own cache, which could mix old files into a new version.
      .then((cache) => cache.addAll(FILES.map((file) => new Request(file, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => names.filter((n) => n.startsWith(PREFIX) && n !== CACHE))
      .then((old) => Promise.all(old.map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  const wanted = request.mode === 'navigate' ? './' : request;
  event.respondWith(
    caches
      .open(CACHE)
      .then((cache) => cache.match(wanted, { ignoreSearch: true }))
      .then((stored) => stored || fetch(request)),
  );
});
