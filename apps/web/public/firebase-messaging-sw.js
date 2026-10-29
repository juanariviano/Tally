/*
 * Service worker web push Tally (FCM). Sengaja tanpa SDK Firebase: kita hanya perlu
 * menampilkan notifikasi dan membuka tautan saat diketuk. Pesan dikirim oleh fungsi
 * sendReminders / sendSettlementReminder (functions/src/services/reminders.ts).
 */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = { notification: { title: "Tally", body: event.data ? event.data.text() : "" } };
  }
  const notification = payload.notification || {};
  const data = payload.data || {};
  const title = notification.title || data.title || "Tally";
  const link = (payload.fcmOptions && payload.fcmOptions.link) || data.link || "/groups";
  event.waitUntil(
    self.registration.showNotification(title, {
      body: notification.body || data.body || "",
      icon: "/pwa-icon/192",
      badge: "/pwa-icon/96",
      tag: data.settlementId ? `settlement-${data.settlementId}` : undefined,
      data: { link },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const link = (event.notification.data && event.notification.data.link) || "/groups";
  event.waitUntil(
    (async () => {
      const url = new URL(link, self.location.origin).href;
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const client of windows) {
        if (client.url === url && "focus" in client) return client.focus();
      }
      return self.clients.openWindow(url);
    })(),
  );
});
