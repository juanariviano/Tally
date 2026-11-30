"use client";

/**
 * Notifikasi push (FCM web) untuk pengingat transfer yang belum lunas.
 * Catatan: di iOS, web push hanya berjalan bila Tally ditambahkan ke Layar Utama (PWA).
 * Token disimpan lewat callable `registerDevice` (klien tidak menulis Firestore langsung).
 */
import { getMessaging, getToken, isSupported } from "firebase/messaging";
import { getFirebase } from "./firebase/client";
import { useEmulators, vapidKey } from "./firebase/config";
import { call } from "./firebase/callable";
import { newId } from "./ids";

const DEVICE_KEY = "tally-device-id";
const PUSH_CACHE = "tally-push-v1";
const PUSH_CONSENT = "/.well-known/tally-push-consent";

export type PushStatus = "enabled" | "disabled" | "denied" | "unsupported" | "unconfigured";

function deviceId(): string {
  try {
    const existing = localStorage.getItem(DEVICE_KEY);
    if (existing) return existing;
    const id = newId().replace(/-/g, "");
    localStorage.setItem(DEVICE_KEY, id);
    return id;
  } catch {
    return newId().replace(/-/g, "");
  }
}

export async function pushStatus(): Promise<PushStatus> {
  if (useEmulators || !vapidKey) return "unconfigured";
  if (!(await isSupported())) return "unsupported";
  if (Notification.permission === "denied") return "denied";
  try {
    const uid = getFirebase().auth.currentUser?.uid;
    void navigator.serviceWorker.getRegistration("/").then((worker) => worker?.update()).catch(() => {});
    const consent = await caches.match(PUSH_CONSENT, { cacheName: PUSH_CACHE });
    return uid && Notification.permission === "granted" && (await consent?.text()) === uid ? "enabled" : "disabled";
  } catch {
    return "disabled";
  }
}

async function registration() {
  return navigator.serviceWorker.register("/firebase-messaging-sw.js", { scope: "/" });
}

export async function enablePush(): Promise<PushStatus> {
  const status = await pushStatus();
  if (status === "unconfigured" || status === "unsupported") return status;
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return permission === "denied" ? "denied" : "disabled";
  const { app, auth } = getFirebase();
  const uid = auth.currentUser?.uid;
  if (!uid) return "disabled";
  const messaging = getMessaging(app);
  const token = await getToken(messaging, { vapidKey, serviceWorkerRegistration: await registration() });
  if (auth.currentUser?.uid !== uid) return "disabled";
  await call("registerDevice", { deviceId: deviceId(), token });
  if (auth.currentUser?.uid !== uid) return "disabled";
  await (await caches.open(PUSH_CACHE)).put(PUSH_CONSENT, new Response(uid));
  return "enabled";
}

export async function disablePush(): Promise<PushStatus> {
  const { auth } = getFirebase();
  const uid = auth.currentUser?.uid;
  await Promise.allSettled([
    window.caches?.delete(PUSH_CACHE),
    navigator.serviceWorker?.getRegistration("/").then(async (worker) => {
      if (!worker) return;
      const notifications = await worker.getNotifications();
      notifications.forEach((notification) => notification.close());
      const subscription = await worker.pushManager.getSubscription();
      await subscription?.unsubscribe();
    }),
  ]);
  const id = localStorage.getItem(DEVICE_KEY);
  if (id && navigator.onLine && uid && auth.currentUser?.uid === uid) {
    await call("unregisterDevice", { deviceId: id }).catch(() => {});
  }
  return "disabled";
}
