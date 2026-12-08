self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil((async () => {
    const home = new URL(self.registration.scope);
    const windows = await self.clients.matchAll({type:'window',includeUncontrolled:true});
    const existing = windows.find((client) => {
      const url = new URL(client.url);
      return url.origin === home.origin && url.pathname.startsWith(home.pathname);
    });
    return existing ? existing.focus() : self.clients.openWindow(home.href);
  })());
});
