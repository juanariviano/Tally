const PUSH_CACHE = "tally-push-v1";
const PUSH_CONSENT = "/.well-known/tally-push-consent";

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  event.waitUntil((async () => {
    const message = event.data?.json();
    const recipientUid = message?.data?.recipientUid;
    if (!recipientUid) return;
    const consent = await caches.match(PUSH_CONSENT, { cacheName: PUSH_CACHE });
    if ((await consent?.text()) !== recipientUid) return;

    await self.registration.showNotification("Tally", {
      body: "Buka Tally untuk melihat notifikasi baru.",
      icon: "/pwa-icon/192",
      badge: "/pwa-icon/96",
      tag: "tally-inbox",
    });
  })().catch(() => {}));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil((async () => {
    const consent = await caches.match(PUSH_CONSENT, { cacheName: PUSH_CACHE });
    if (!consent) return;
    const url = new URL("/notifikasi", self.location.origin).href;
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const inbox = windows.find((client) => client.url === url);
    return inbox ? inbox.focus() : self.clients.openWindow(url);
  })());
});
