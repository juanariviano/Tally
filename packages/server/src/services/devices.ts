/**
 * Token FCM per perangkat: `users/{uid}/devices/{deviceId}`. Ditulis lewat callable (bukan
 * langsung dari klien) karena rules hanya mengizinkan klien mengubah `users/{uid}.name`.
 */
import { Timestamp } from "firebase-admin/firestore";
import type { DeviceDoc, registerDeviceInputSchema, unregisterDeviceInputSchema } from "@tally/core";
import type { z } from "zod";
import { db } from "../lib/admin";
import { devicesCol } from "../lib/refs";
import type { Actor } from "../policies";

const MAX_DEVICES = 10;

export async function registerDevice(actor: Actor, input: z.output<typeof registerDeviceInputSchema>) {
  const col = devicesCol(actor.uid); // selalu milik pemanggil — uid dari token, bukan dari body
  return db().runTransaction(async (t) => {
    const [existing, all] = await Promise.all([t.get(col.doc(input.deviceId)), t.get(col.orderBy("updatedAt", "desc"))]);
    const now = Timestamp.now();
    const doc: DeviceDoc<Timestamp> = {
      token: input.token,
      createdAt: (existing.get("createdAt") as Timestamp | undefined) ?? now,
      updatedAt: now,
    };
    t.set(col.doc(input.deviceId), doc);
    // Batasi jumlah perangkat; hapus yang paling lama tidak diperbarui, dan token duplikat.
    const others = all.docs.filter((d) => d.id !== input.deviceId);
    others.filter((d) => d.get("token") === input.token).forEach((d) => t.delete(d.ref));
    others.slice(MAX_DEVICES - 1).forEach((d) => t.delete(d.ref));
    return { ok: true as const };
  });
}

export async function unregisterDevice(actor: Actor, input: z.output<typeof unregisterDeviceInputSchema>) {
  const ref = devicesCol(actor.uid).doc(input.deviceId);
  await db().runTransaction(async (t) => {
    const snap = await t.get(ref);
    if (snap.exists) t.delete(ref);
  });
  return { ok: true as const };
}
