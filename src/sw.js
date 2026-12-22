// Filled in by vite.config.js at build time.
const CACHE = '__CACHE__', FILES = ['__FILES__']
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())))
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((all) => Promise.all(all.filter((k) => k.startsWith('maze95-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())))
self.addEventListener('fetch', (e) => {
  const { request } = e
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return
  // The page itself comes fresh when there is a connection, so updates arrive at once.
  if (request.mode === 'navigate') e.respondWith(fetch(request).catch(() => caches.match('./', { ignoreSearch: true, ignoreVary: true })))
  else e.respondWith(caches.match(request, { ignoreVary: true }).then((hit) => hit || fetch(request)))
})
