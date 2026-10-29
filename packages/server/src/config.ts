/**
 * Konfigurasi server dari variabel lingkungan (Vercel → Settings → Environment Variables;
 * lokal: apps/web/.env.local). Divalidasi Zod sekali saat pertama dipakai, bukan saat impor,
 * supaya `next build` dan test tidak butuh rahasia.
 *
 * RAHASIA (tandai "Sensitive" di Vercel, jangan pernah NEXT_PUBLIC_*):
 *   FIREBASE_SERVICE_ACCOUNT_BASE64, RECEIPT_AI_API_KEY, CRON_SECRET.
 */
import { z } from "zod";

const flag = z.enum(["true", "false"]).default("false").transform((v) => v === "true");

const envSchema = z.object({
  /** JSON service account Firebase, di-base64 (satu baris). Kosong = mode emulator. */
  FIREBASE_SERVICE_ACCOUNT_BASE64: z.string().default(""),
  /** URL publik aplikasi (tanpa garis miring di akhir), untuk tautan di notifikasi pengingat. */
  APP_URL: z.string().default(""),
  /** Disediakan Vercel otomatis: domain produksi project, dipakai bila APP_URL kosong. */
  VERCEL_PROJECT_PRODUCTION_URL: z.string().default(""),
  /** Tolak permintaan tanpa token App Check yang valid. */
  ENFORCE_APP_CHECK: flag,
  /** Pembaca struk (ADR 0007, 0008). */
  RECEIPT_AI_API_KEY: z.string().default(""),
  RECEIPT_AI_PROVIDER: z.string().default("gemini"),
  RECEIPT_AI_BASE_URL: z.string().default("https://api.mistral.ai/v1"),
  /** Diuji 2026-10-29 dengan struk nyata: 3.5-flash akurat ±16 detik; 3.8-flash sering timeout di tier gratis. */
  RECEIPT_AI_MODEL: z.string().default("gemini-3.5-flash"),
  /** Dipakai bila model utama penuh/timeout. Cepat tapi kurang akurat; validasi menandai hasil yang meleset. "none" = mati. */
  RECEIPT_AI_FALLBACK_MODEL: z.string().default("gemini-3.5-flash-lite"),
  RECEIPT_AI_REASONING_EFFORT: z.string().default("none"),
  SCAN_DAILY_LIMIT: z.coerce.number().int().min(0).default(20),
  /** Dikirim Vercel Cron sebagai `Authorization: Bearer <CRON_SECRET>`. Kosong = cron ditolak. */
  CRON_SECRET: z.string().default(""),
});

export type ServerEnv = z.output<typeof envSchema> & { appUrl: string };

let cached: ServerEnv | null = null;

export function env(): ServerEnv {
  if (cached) return cached;
  // Variabel yang diset kosong diperlakukan sama dengan tidak diset (pakai default).
  const raw = Object.fromEntries(Object.entries(process.env).filter(([, v]) => v !== ""));
  const parsed = envSchema.parse(raw);
  const appUrl = (
    parsed.APP_URL ||
    (parsed.VERCEL_PROJECT_PRODUCTION_URL ? `https://${parsed.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000")
  ).replace(/\/+$/, "");
  cached = { ...parsed, appUrl };
  return cached;
}

/** Hanya untuk test: paksa env dibaca ulang. */
export function resetEnvForTests() {
  cached = null;
}
