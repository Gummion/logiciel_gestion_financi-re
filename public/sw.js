const V = 'gf-2';
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.add('/')).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => { const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return;
  if (u.pathname.startsWith('/_next/static/')) e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(x => { if (x.ok) { const y = x.clone(); caches.open(V).then(c => c.put(e.request, y)); } return x; })));
  else if (u.pathname === '/' && e.request.mode === 'navigate') e.respondWith(fetch(e.request).then(x => { if (x.ok) { const y = x.clone(); caches.open(V).then(c => c.put('/', y)); } return x; }).catch(() => caches.match('/'))); });
