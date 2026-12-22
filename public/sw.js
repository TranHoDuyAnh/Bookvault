self.addEventListener('push', (event) => {
  if (!event.data) return;

  let payload = {
    title: 'HomeBase',
    body: 'Bạn có nhắc nhở mới.',
    url: '/app/today',
    tag: 'homebase-reminder',
  };

  try {
    const parsed = event.data.json();
    payload = { ...payload, ...parsed };
  } catch {
    payload.body = event.data.text();
  }

  // Show the number of open items on the home-screen icon (iOS 16.4+ installed web apps).
  const badgeUpdate =
    typeof payload.badgeCount === 'number' && self.navigator && self.navigator.setAppBadge
      ? (payload.badgeCount > 0
          ? self.navigator.setAppBadge(payload.badgeCount)
          : self.navigator.clearAppBadge()
        ).catch(() => {})
      : Promise.resolve();

  event.waitUntil(
    Promise.all([badgeUpdate, self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: '/icon.png',
      badge: '/apple-icon.png',
      tag: payload.tag,
      renotify: true,
      data: { url: payload.url || '/app/today' },
    })])
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || '/app/today';

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if ('focus' in client) {
          client.navigate(targetUrl);
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
    })
  );
});
