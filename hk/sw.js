// GitHub Pages apps share CacheStorage; this namespace belongs only to this scope.
const CACHE_PREFIX = `mtr-hk:${self.registration.scope}:`;
const CACHE = `${CACHE_PREFIX}v16`;
const APP_SHELL = ['./', './index.html', './readability.css', './mtr-network.js', './panel-back.js', './manifest.json', './icon-192.png', './icon-512.png'];
self.addEventListener('install', event => event.waitUntil(
  caches.open(CACHE).then(cache => cache.addAll(APP_SHELL)).then(() => self.skipWaiting())
));
self.addEventListener('activate', event => event.waitUntil(
  caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE)
    .map(key => caches.delete(key)))).then(() => self.clients.claim())
));
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  event.respondWith(fetch(event.request).catch(async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(event.request);
    if (cached) return cached;
    // Never return HTML in place of a script, image, stylesheet or API response.
    if (event.request.mode === 'navigate' && event.request.url.startsWith(self.registration.scope)) {
      const page = await cache.match(new URL('./index.html', self.registration.scope).href);
      if (page) return page;
    }
    return Response.error();
  }));
});
self.addEventListener('message', event => {
  const d = event.data || {};
  if (d.type !== 'MTR_LOCAL_ALERT') return;
  event.waitUntil(self.registration.showNotification(d.title || '港鐵落車提醒', {
    body: d.body || '', icon: './icon-192.png', badge: './icon-192.png',
    tag: d.tag || 'mtr-local-alert', renotify: true, vibrate: [300, 120, 300, 120, 500],
    requireInteraction: true, silent: false
  }));
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil(clients.matchAll({type: 'window', includeUncontrolled: true}).then(list => {
    const client = list.find(item => item.url.startsWith(self.registration.scope) && 'focus' in item);
    return client ? client.focus() : clients.openWindow(self.registration.scope);
  }));
});
