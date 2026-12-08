/* Photon Lab service worker: the whole app and its data are cached on first visit, so it opens with no network. */
const VERSION = 'photonlab-a459fc5442';
const FONTS = 'photonlab-fonts';
const SHELL = ['./', 'index.html', 'draws.json', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('photonlab-') && k !== VERSION && k !== FONTS).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin) {
    // app shell and data: answer from the cache at once, refresh the cache in the background
    e.respondWith(caches.open(VERSION).then(async cache => {
      const hit = (await cache.match(req, { ignoreSearch: true })) || (req.mode === 'navigate' ? await cache.match('index.html') : undefined);
      const fresh = fetch(req).then(res => { if (res && res.ok) cache.put(req, res.clone()); return res; }).catch(() => undefined);
      if (hit) { e.waitUntil(fresh); return hit; }
      return (await fresh) || new Response('Offline and not cached yet.', { status: 503, headers: { 'Content-Type': 'text/plain' } });
    }));
  } else if (/(^|\.)fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) {
    // typefaces: fetched once, then kept
    e.respondWith(caches.open(FONTS).then(async cache => (await cache.match(req)) || fetch(req).then(res => { if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone()); return res; })));
  }
  // anything else (the public result mirrors) always goes to the network
});
