/**
 * Adapter HTTP: Request (Route Handler Next.js di Vercel) → handler API → Response (ADR 0009).
 *
 * Di Cloud Functions, platform memverifikasi token sebelum handler jalan. Di sini KITA yang
 * melakukannya, dengan urutan:
 *   1. Nama endpoint harus ada di tabel handler (selain itu 404).
 *   2. App Check: token di header X-Firebase-AppCheck diverifikasi Admin SDK (wajib bila dipaksa).
 *   3. (a) Identitas: token ID Firebase di `Authorization: Bearer` diverifikasi Admin SDK.
 *      Token salah → 401 dan handler TIDAK dipanggil. uid tidak pernah diambil dari body.
 *   4. Body JSON → `data`; validasi Zod (c), keanggotaan (b), dan transaksi (d) ada di handler.
 * Semua error dipetakan ke `{ error: { code, message, details? } }`; error tak terduga
 * disembunyikan dari klien dan dicatat di log.
 */
import { createHash, timingSafeEqual } from "node:crypto";
import type { DecodedIdToken } from "firebase-admin/auth";
import { ApiError, toApiError } from "./lib/errors";
import { logger } from "./lib/logger";

export interface ApiRequest {
  data: unknown;
  /** null = tanpa login. Diisi HANYA dari token ID yang sudah diverifikasi. */
  auth: { uid: string; token: DecodedIdToken } | null;
  /** IP klien (untuk rate limit). */
  ip: string;
}

export type ApiHandler = (request: ApiRequest) => Promise<unknown>;

export interface ApiDeps {
  handlers: Readonly<Record<string, ApiHandler>>;
  verifyIdToken: (token: string) => Promise<DecodedIdToken>;
  verifyAppCheckToken: (token: string) => Promise<unknown>;
  enforceAppCheck: boolean;
}

/** Vercel menolak body > 4,5 MB; batas yang sama dijaga di sini untuk server lain/lokal. */
const MAX_BODY_CHARS = 4_500_000;

function json(status: number, body: unknown): Response {
  return Response.json(body, { status, headers: { "cache-control": "no-store" } });
}

function errorResponse(error: ApiError): Response {
  const details = error.details === undefined ? {} : { details: error.details };
  return json(error.httpStatus, { error: { code: error.code, message: error.message, ...details } });
}

/** Vercel mengisi x-forwarded-for sendiri (nilai dari klien ditimpa), jadi aman untuk rate limit. */
export function clientIp(headers: Headers): string {
  return headers.get("x-forwarded-for")?.split(",")[0]?.trim() || headers.get("x-real-ip") || "unknown";
}

export function createApiHandler(deps: ApiDeps) {
  return async function handle(name: string, request: Request): Promise<Response> {
    // Object.hasOwn: "toString", "__proto__", dll. bukan endpoint.
    const handler = Object.hasOwn(deps.handlers, name) ? deps.handlers[name] : undefined;
    if (!handler) return errorResponse(new ApiError("not-found", "Endpoint tidak ditemukan."));

    const appCheckToken = request.headers.get("x-firebase-appcheck");
    let appVerified = false;
    if (appCheckToken) {
      appVerified = await deps.verifyAppCheckToken(appCheckToken).then(
        () => true,
        () => false,
      );
    }
    if (deps.enforceAppCheck && !appVerified) {
      return errorResponse(new ApiError("unauthenticated", "Aplikasi tidak terverifikasi. Muat ulang halaman lalu coba lagi."));
    }

    let auth: ApiRequest["auth"] = null;
    const authorization = request.headers.get("authorization");
    if (authorization !== null) {
      const bearer = /^Bearer (\S+)$/.exec(authorization)?.[1];
      const token = bearer ? await deps.verifyIdToken(bearer).catch(() => null) : null;
      if (!token) return errorResponse(new ApiError("unauthenticated", "Sesi kamu sudah berakhir. Masuk lagi."));
      auth = { uid: token.uid, token };
    }

    const text = await request.text();
    if (text.length > MAX_BODY_CHARS) return errorResponse(new ApiError("invalid-argument", "Permintaan terlalu besar."));
    let data: unknown;
    try {
      data = JSON.parse(text);
    } catch {
      return errorResponse(new ApiError("invalid-argument", "Format permintaan tidak valid."));
    }

    try {
      const result = await handler({ data, auth, ip: clientIp(request.headers) });
      return json(200, { result });
    } catch (error) {
      return errorResponse(toApiError(error, name));
    }
  };
}

/** Perbandingan waktu-konstan (lewat hash agar panjangnya sama), supaya secret tidak bisa ditebak per karakter. */
function sameSecret(a: string, b: string): boolean {
  const digest = (v: string) => createHash("sha256").update(v).digest();
  return timingSafeEqual(digest(a), digest(b));
}

/** Secret kosong (lupa diisi di Vercel) SELALU ditolak, apa pun header-nya. */
export function isCronAuthorized(authorization: string, secret: string): boolean {
  return secret.length > 0 && sameSecret(authorization, `Bearer ${secret}`);
}

/** Endpoint Vercel Cron: hanya jalan bila header = `Bearer <CRON_SECRET>` dan secret sudah diisi. */
export function createCronHandler(deps: { secret: () => string; run: () => Promise<unknown> }) {
  return async function handle(request: Request): Promise<Response> {
    if (!isCronAuthorized(request.headers.get("authorization") ?? "", deps.secret())) {
      return json(401, { error: { code: "unauthenticated", message: "Tidak diizinkan." } });
    }
    try {
      const result = await deps.run();
      logger.info("Cron selesai", { result });
      return json(200, { result });
    } catch (error) {
      logger.error("Cron gagal", { error });
      return json(500, { error: { code: "internal", message: "Cron gagal." } });
    }
  };
}
