// Wide Skies offline support.
// When the phone is online, the game page always comes fresh from the internet (so updates arrive right away);
// the saved copy is only used when there's no connection. Icons and the 3D library come from the saved copy.
const CACHE = 'wide-skies-v109';
const CORE = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png',
  'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(CORE.map(u => c.add(new Request(u, {cache: 'reload'})).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
const isPage = req => req.mode === 'navigate' || /\/(index\.html)?$/.test(new URL(req.url).pathname);
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  if (new URL(req.url).pathname.endsWith('/sw.js')) return;
  if (isPage(req)) {
    // network first, skipping every cache on the way (GitHub's included), with the saved copy as the offline fallback
    e.respondWith((async () => {
      const c = await caches.open(CACHE);
      try {
        const u = new URL('./index.html', self.registration.scope); u.searchParams.set('t', Date.now());
        const res = await Promise.race([fetch(u, {cache: 'no-store'}), new Promise((_, no) => setTimeout(() => no(new Error('slow')), 6000))]);
        if (res && res.ok) { c.put('./index.html', res.clone()); return res; }
        throw new Error('bad');
      } catch (err) {
        return (await c.match('./index.html')) || (await c.match('./')) || Response.error();
      }
    })());
    return;
  }
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(req, {ignoreSearch: true});
    const net = fetch(req).then(res => { if (res && (res.ok || res.type === 'opaque')) c.put(req, res.clone()); return res; }).catch(() => null);
    if (hit) { e.waitUntil(net); return hit; }
    const res = await net;
    return res || Response.error();
  }));
});
