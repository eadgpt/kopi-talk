// Keeps the page itself on the device, so it opens with no signal. Headlines come from
// the network first; the page falls back to the last set it stored.
const NAME = 'kopi-talk-20261231233755';
const SHELL = ['./', 'tiles.css?v=20261231233755', 'tiles.js?v=20261231233755', 'reader.css?v=20261231233755', 'reader.js?v=20261231233755', 'manifest.json', 'icons/icon-192.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(NAME).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(k => Promise.all(k.filter(n => n !== NAME && /^(void-deck|kaypoh|kopi-talk)-/.test(n)).map(n => caches.delete(n))))
  .then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.pathname.endsWith('news.json')) return;
  if (/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) {
    e.respondWith(caches.open(NAME).then(c => c.match(e.request).then(hit => hit || fetch(e.request).then(r => { c.put(e.request, r.clone()); return r; }))));
  } else if (u.origin === location.origin) {
    e.respondWith(fetch(e.request).then(r => {
      if (r.ok) { const copy = r.clone(); caches.open(NAME).then(c => c.put(e.request.mode === 'navigate' ? './' : e.request, copy)); }
      return r;
    }).catch(() => caches.match(e.request.mode === 'navigate' ? './' : e.request)));
  }
});
