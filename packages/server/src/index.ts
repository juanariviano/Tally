/**
 * Pintu masuk @tally/server untuk Route Handler Next.js (ADR 0009). HANYA boleh diimpor dari
 * apps/web/src/app/api/** — kode ini memegang kunci Admin SDK dan melewati security rules.
 *
 * Aturan lapisan: http.ts (token, App Check, JSON) → handlers/ (identitas + Zod) →
 * services/ (runTransaction + policies/) → @tally/core.
 */
import { env } from "./config";
import { HANDLERS } from "./handlers";
import { createApiHandler, createCronHandler } from "./http";
import { adminAuth, appCheck } from "./lib/admin";
import { logger } from "./lib/logger";
import { purgeDeletedGroups } from "./services/groups";
import { purgeClosedGroupProofs } from "./services/proofs";
import { runScheduledReminders } from "./services/reminders";

let api: ReturnType<typeof createApiHandler> | null = null;

/**
 * POST /api/<nama>. Dependensi dibuat saat permintaan pertama, bukan saat `next build`.
 * Admin SDK diinisialisasi di sini (bukan di dalam verifyIdToken), supaya env yang kurang
 * menjadi 500 "belum dikonfigurasi" yang tercatat di log — bukan 401 palsu atau 503 yang
 * membuat outbox klien terus mencoba ulang.
 */
export async function handleApiRequest(name: string, request: Request): Promise<Response> {
  if (!api) {
    try {
      const auth = adminAuth();
      const check = appCheck();
      api = createApiHandler({
        handlers: HANDLERS,
        verifyIdToken: (token) => auth.verifyIdToken(token),
        verifyAppCheckToken: (token) => check.verifyToken(token),
        enforceAppCheck: env().ENFORCE_APP_CHECK,
      });
    } catch (error) {
      logger.error("Konfigurasi server belum lengkap", { error });
      return Response.json(
        { error: { code: "internal", message: "Server belum dikonfigurasi. Hubungi admin aplikasi." } },
        { status: 500, headers: { "cache-control": "no-store" } },
      );
    }
  }
  return api(name, request);
}

/**
 * GET /api/cron/reminders, dipanggil Vercel Cron setiap hari (vercel.json): kirim pengingat,
 * lalu lanjutkan pembersihan grup terhapus dan bukti bayar grup tertutup.
 */
export const handleReminderCron = createCronHandler({
  secret: () => env().CRON_SECRET,
  run: async () => ({
    groups: await purgeDeletedGroups(),
    reminders: await runScheduledReminders(),
    proofs: await purgeClosedGroupProofs(),
  }),
});
