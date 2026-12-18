// Flop Lab offline support. The page itself is fetched fresh whenever there is signal
// (so updates show up right away) and served from the cache when there isn't.
const CACHE = 'floplab-v1';
const CORE = ['./', 'index.html', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png',
  'https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.20.0/dist/tf.min.js'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(CORE.map(u => c.add(new Request(u, { mode: u.startsWith('http') ? 'cors' : 'same-origin' })).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('floplab-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
const cacheable = u => u.origin === self.location.origin || u.host === 'cdn.jsdelivr.net' || u.host === 'fonts.googleapis.com' || u.host === 'fonts.gstatic.com';
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const u = new URL(req.url); if (!cacheable(u)) return;
  if (req.mode === 'navigate' || (u.origin === self.location.origin && /\/(index\.html)?$/.test(u.pathname))) {
    // network first for the page
    e.respondWith(fetch(req).then(r => { if (r.ok) { const cp = r.clone(); caches.open(CACHE).then(c => c.put('index.html', cp)); } return r; })
      .catch(() => caches.match('index.html').then(r => r || caches.match('./'))));
    return;
  }
  // everything else: cache first, fill the cache on first use (model files skip this: the app keeps them in its own store)
  if (u.origin === self.location.origin && u.pathname.includes('/model/')) return;
  e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => {
    if (r && (r.ok || r.type === 'opaque') && !u.pathname.endsWith('.mp4')) { const cp = r.clone(); caches.open(CACHE).then(c => c.put(req, cp)); }
    return r;
  })));
});
