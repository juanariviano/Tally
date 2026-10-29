/**
 * Pembatas laju sederhana (fixed window) yang disimpan di Firestore: `rateLimits/{key}`.
 * Dipakai untuk joinGroup/previewInvite (per uid & per IP), createGroup, createInvite,
 * pengingat manual, dan kuota scan struk.
 *
 * Biaya: 1 baca + 1 tulis per panggilan yang dibatasi. Satu dokumen per (aksi, uid/IP) yang ditimpa
 * tiap jendela, jadi jumlahnya tidak tumbuh terhadap waktu. `expiresAt` disiapkan untuk TTL Firestore,
 * tapi TTL butuh billing aktif sehingga tidak dipakai di paket Spark (docs/SETUP-MANUAL.md §6).
 */
import { ApiError } from "../lib/errors";
import { Timestamp } from "firebase-admin/firestore";
import { db } from "../lib/admin";
import { rateLimitRef } from "../lib/refs";

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
}

export async function consumeRateLimit(key: string, limit: number, windowSeconds: number): Promise<RateLimitResult> {
  const ref = rateLimitRef(key);
  const windowMs = windowSeconds * 1000;
  return db().runTransaction(async (t) => {
    const snap = await t.get(ref);
    const now = Date.now();
    const windowStart = Math.floor(now / windowMs) * windowMs;
    const count = snap.exists && snap.get("windowStart") === windowStart ? (snap.get("count") as number) : 0;
    if (count >= limit) return { allowed: false, remaining: 0 };
    t.set(ref, {
      count: count + 1,
      windowStart,
      expiresAt: Timestamp.fromMillis(windowStart + windowMs * 2),
    });
    return { allowed: true, remaining: limit - count - 1 };
  });
}

export async function enforceRateLimit(key: string, limit: number, windowSeconds: number, message: string) {
  const result = await consumeRateLimit(key, limit, windowSeconds);
  if (!result.allowed) throw new ApiError("resource-exhausted", message);
  return result;
}
