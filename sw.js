// Call and message alerts for family phones. The Cloud Function pushes {kind:'ring'|'missed', callId, title, body, n} every few
// seconds while a call rings; each push replaces the previous alert so the phone sounds again, like a ring.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json(); } catch (x) { d = { title: 'Call', body: e.data ? e.data.text() : '' }; }
  e.waitUntil((async () => {
    const old = await self.registration.getNotifications();
    if (d.callId) old.filter(n => n.data && n.data.callId === d.callId).forEach(n => n.close()); // a message never clears another alert
    await self.registration.showNotification(d.title || 'Joe is calling', {
      body: d.body || '', tag: d.kind === 'msg' ? 'msg:' + d.msgId : (d.callId || 'call') + ':' + (d.kind || '') + ':' + (d.n || 0), renotify: true,
      requireInteraction: d.kind === 'ring', vibrate: d.kind === 'ring' ? [500, 250, 500, 250, 500] : [200],
      icon: 'icon-192.png', badge: 'icon-192.png', data: { callId: d.callId, kind: d.kind, msgId: d.msgId }
    });
  })());
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const d = e.notification.data || {};
  const url = new URL('call/' + (d.kind === 'msg' ? '#msgs' : d.kind === 'ring' && d.callId ? '#call=' + d.callId : ''), self.registration.scope).href;
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of all) if (c.url.includes('/call/') && 'focus' in c) { await c.navigate(url).catch(() => {}); return c.focus(); }
    return self.clients.openWindow(url);
  })());
});
