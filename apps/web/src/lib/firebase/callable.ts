"use client";

/**
 * Pemanggil endpoint API bertipe: POST /api/<nama> (ADR 0009). Kontrak input/output diambil
 * dari `CallableMap` di @tally/core, jadi salah nama atau salah bentuk input ketahuan saat
 * typecheck.
 *
 * Token ID Firebase dikirim di header Authorization dan diverifikasi server
 * (packages/server/src/http.ts); identitas tidak pernah dikirim di body. Klien TIDAK pernah
 * menulis langsung ke Firestore — semua penulisan lewat sini.
 */
import { getToken } from "firebase/app-check";
import { API_BASE_PATH, type CallableInput, type CallableName, type CallableOutput } from "@tally/core";
import { getFirebase } from "./client";

/** Error dari server: `{ error: { code, message, details } }` (kode sama dengan kode callable Firebase). */
export class ApiCallError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
  }
}

/** Scan struk menunggu AI; endpoint lain cepat. */
const TIMEOUT_MS: Partial<Record<CallableName, number>> = { scanReceipt: 70_000, unregisterDevice: 3_000 };

async function authHeaders(): Promise<Record<string, string>> {
  const { auth, appCheck } = getFirebase();
  const headers: Record<string, string> = { "content-type": "application/json" };
  const user = auth.currentUser;
  if (user) headers.authorization = `Bearer ${await user.getIdToken()}`; // diperbarui otomatis bila kedaluwarsa
  if (appCheck) {
    const token = await getToken(appCheck, false).then((r) => r.token, () => "");
    if (token) headers["x-firebase-appcheck"] = token;
  }
  return headers;
}

export async function call<N extends CallableName>(name: N, input: CallableInput<N>): Promise<CallableOutput<N>> {
  const response = await fetch(`${API_BASE_PATH}/${name}`, {
    method: "POST",
    headers: await authHeaders(),
    body: JSON.stringify(input),
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS[name] ?? 45_000),
  });
  type Payload = { result?: CallableOutput<N>; error?: { code?: string; message?: string; details?: unknown } };
  const payload = (await response.json().catch(() => null)) as Payload | null;
  if (response.ok && payload && "result" in payload) return payload.result as CallableOutput<N>;

  // Bukan respons dari server kita (mis. halaman error Vercel): tebak dari status HTTP.
  const error = payload?.error;
  const fallbackCode = response.status === 413 ? "invalid-argument" : response.status >= 500 ? "unavailable" : "unknown";
  const fallbackMessage = response.status === 413 ? "Foto terlalu besar. Coba foto ulang." : "Terjadi kesalahan. Coba lagi.";
  throw new ApiCallError(error?.code ?? fallbackCode, error?.message ?? fallbackMessage, error?.details);
}

export interface CallError {
  code: string;
  message: string;
  fieldErrors?: Record<string, string[] | undefined>;
  /** Layak dicoba ulang otomatis (jaringan putus, server sibuk). */
  retryable: boolean;
}

const RETRYABLE = new Set(["unavailable", "deadline-exceeded", "aborted", "cancelled"]);
const OFFLINE: CallError = { code: "unavailable", message: "Tidak ada koneksi. Coba lagi saat sinyal kembali.", retryable: true };

/** Mengubah error apa pun menjadi pesan Bahasa Indonesia yang aman ditampilkan. */
export function toCallError(error: unknown): CallError {
  const offline = typeof navigator !== "undefined" && !navigator.onLine;
  if (offline) return OFFLINE;
  if (error instanceof ApiCallError) {
    const details = (error.details ?? {}) as { fieldErrors?: Record<string, string[] | undefined> };
    return {
      code: error.code,
      message: error.message || "Terjadi kesalahan. Coba lagi.",
      fieldErrors: details.fieldErrors,
      retryable: RETRYABLE.has(error.code),
    };
  }
  // AbortSignal.timeout → server terlalu lama. Aman dicoba ulang: penulisan idempoten (clientRequestId).
  if (error instanceof DOMException && (error.name === "TimeoutError" || error.name === "AbortError")) {
    return { code: "deadline-exceeded", message: "Server terlalu lama merespons. Coba lagi.", retryable: true };
  }
  if (error instanceof TypeError) return OFFLINE; // fetch gagal di jaringan
  return { code: "unknown", message: "Terjadi kesalahan. Coba lagi.", retryable: false };
}
