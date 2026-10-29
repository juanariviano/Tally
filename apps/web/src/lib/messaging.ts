"use client";

/**
 * Notifikasi push (FCM web) untuk pengingat transfer yang belum lunas.
 * Catatan: di iOS, web push hanya berjalan bila Tally ditambahkan ke Layar Utama (PWA).
 * Token disimpan lewat callable `registerDevice` (klien tidak menulis Firestore langsung).
 */
import { deleteToken, getMessaging, getToken, isSupported } from "firebase/messaging";
import { getFirebase } from "./firebase/client";
import { useEmulators, vapidKey } from "./firebase/config";
import { call } from "./firebase/callable";
import { newId } from "./ids";

const DEVICE_KEY = "tally-device-id";
const ENABLED_KEY = "tally-push-enabled";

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
    return localStorage.getItem(ENABLED_KEY) === "1" && Notification.permission === "granted" ? "enabled" : "disabled";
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
  const messaging = getMessaging(getFirebase().app);
  const token = await getToken(messaging, { vapidKey, serviceWorkerRegistration: await registration() });
  await call("registerDevice", { deviceId: deviceId(), token });
  localStorage.setItem(ENABLED_KEY, "1");
  return "enabled";
}

export async function disablePush(): Promise<PushStatus> {
  try {
    const messaging = getMessaging(getFirebase().app);
    await deleteToken(messaging);
  } catch {
    // Token mungkin sudah tidak ada; tetap hapus pendaftarannya di server.
  }
  await call("unregisterDevice", { deviceId: deviceId() });
  localStorage.removeItem(ENABLED_KEY);
  return "disabled";
}
