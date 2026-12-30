const CACHE = 'home-1', SHELL = ['./', './app.js', './config.js', './manifest.json', './icone-192.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())));
const mine = u => u.origin === location.origin || u.href.startsWith('https://www.gstatic.com/firebasejs/') || u.hostname.startsWith('fonts.');
self.addEventListener('fetch', e => { // internet primeiro; sem internet, usa a cópia guardada
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || !mine(u)) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); e.waitUntil(caches.open(CACHE).then(x => x.put(e.request, c))); } return r; })
    .catch(async () => await caches.match(e.request) || (e.request.mode === 'navigate' ? caches.match('./') : Response.error())));
});
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json(); } catch {}
  const n = d.notification || d.data || {};
  e.waitUntil(self.registration.showNotification(n.title || 'Home', {body: n.body || 'Tem limpeza amanhã.', icon: './icone-192.png', tag: 'limpeza'}));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({type: 'window'}).then(w => w.length ? w[0].focus() : self.clients.openWindow('./#limpeza')));
});
