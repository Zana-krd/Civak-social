// Rûpel service worker: device notifications only (no caching).
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('push', (event) => {
  let d = {};
  try { d = event.data ? event.data.json() : {}; } catch (e) {}
  event.waitUntil((async () => {
    // the app is open and in front: no device notification (the app shows it itself, with its own sound)
    const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const seen = list.find((c) => c.visibilityState === 'visible' && c.focused);
    if (seen) { try { seen.postMessage({ type: 'rupel-push' }); } catch (e) {} return; }
    await self.registration.showNotification(d.title || 'Rûpel', {
      body: d.body || '',
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      tag: d.tag,
      data: { url: d.url || '/' },
    });
  })());
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || '/';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if ('focus' in c) {
          // open the linked page (e.g. today's question) when it is not just the home page
          return c.focus().then((w) => (w && 'navigate' in w && url !== '/' ? w.navigate(url) : w));
        }
      }
      return self.clients.openWindow(url);
    })
  );
});
