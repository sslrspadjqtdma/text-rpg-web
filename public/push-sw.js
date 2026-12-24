// 서비스 워커에 더해지는 알림 코드 (vite.config.js의 importScripts)
self.addEventListener('push', (event) => {
  let message = {};
  try {
    message = event.data.json();
  } catch {
    // 내용을 읽지 못해도 알림은 띄웁니다. 띄우지 않으면 브라우저가 알림을 막을 수 있습니다.
  }
  event.waitUntil(self.registration.showNotification(message.title || '텍스트 RPG', {
    body: message.body || '새 소식이 있습니다.',
    icon: '/icon-192.png',
    tag: message.tag || 'news',
    renotify: true,
  }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil((async () => {
    const pages = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (pages.length) return pages[0].focus();
    return self.clients.openWindow('/');
  })());
});
