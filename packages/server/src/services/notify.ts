/**
 * Mengirim notifikasi ke satu akun lewat Firebase Cloud Messaging (web push, gratis di Spark) ke
 * semua perangkat terdaftarnya. Token yang sudah tidak berlaku dibersihkan.
 *
 * Dipanggil SETELAH transaksi Firestore berhasil (bukan di dalamnya): notifikasi bukan bagian dari
 * kebenaran data, jadi kegagalan kirim tidak boleh membatalkan perubahan status. Kanal lain (bot
 * Telegram) cukup ditambahkan di sini.
 */
import type { NotificationDoc } from "@tally/core";
import type { Timestamp, Transaction } from "firebase-admin/firestore";
import { env } from "../config";
import { messaging } from "../lib/admin";
import { logger } from "../lib/logger";
import { devicesCol, notificationsCol } from "../lib/refs";

export interface Notice {
  title: string;
  body: string;
  /** Path di aplikasi, mis. `/groups/abc/settle`. */
  path: string;
  data?: Record<string, string>;
}

/** Kotak masuk ikut commit bersama perubahan yang memicu notifikasi. */
export function recordNotification(t: Transaction, uid: string | null, notice: Notice, now: Timestamp) {
  if (!uid) return;
  const doc: NotificationDoc<Timestamp> = {
    title: notice.title,
    body: notice.body,
    path: notice.path,
    createdAt: now,
    readAt: null,
  };
  t.create(notificationsCol(uid).doc(), doc);
}

const INVALID_TOKEN_ERRORS = new Set([
  "messaging/registration-token-not-registered",
  "messaging/invalid-registration-token",
  "messaging/invalid-argument",
]);

/** Jumlah perangkat yang menerima. uid null (nama belum diklaim) → 0. */
export async function sendPush(uid: string | null, notice: Notice): Promise<number> {
  if (!uid) return 0;
  const devices = await devicesCol(uid).get();
  if (devices.empty) return 0;
  const link = `${env().appUrl}${notice.path}`;
  const response = await messaging().sendEachForMulticast({
    tokens: devices.docs.map((d) => d.get("token") as string),
    notification: { title: notice.title, body: notice.body },
    data: { ...notice.data, link },
    webpush: { fcmOptions: { link } },
  });
  await Promise.all(
    response.responses.map((r, i) =>
      !r.success && r.error && INVALID_TOKEN_ERRORS.has(r.error.code) ? devices.docs[i]!.ref.delete() : null,
    ),
  );
  return response.successCount;
}

/** Versi "kirim dan lupakan" untuk setelah commit: error dicatat, tidak dilempar. */
export async function notifyQuietly(uid: string | null, notice: Notice): Promise<void> {
  try {
    await sendPush(uid, notice);
  } catch (error) {
    logger.warn("Notifikasi gagal dikirim", { path: notice.path, error });
  }
}
