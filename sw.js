// MASCOT service worker — network-first for kernefiler (så opdateringer altid slår igennem), cache-first for billeder.
const CACHE = 'sa-mascot-v2-1';
const NETWORK_FIRST = /(\/|\.html|\.js|\.css|\.json|\.webmanifest)$/;
self.addEventListener('install', e => { e.waitUntil(self.skipWaiting()); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('sa-mascot') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;
  const put = res => { if (res.ok) { const c = res.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); } return res; };
  if (NETWORK_FIRST.test(url.pathname)) e.respondWith(fetch(e.request).then(put).catch(() => caches.match(e.request)));
  else e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(put)));
});
