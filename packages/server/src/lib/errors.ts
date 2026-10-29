/**
 * Semua error yang keluar dari handler API harus berupa ApiError dengan pesan yang aman
 * ditampilkan. Error tak terduga dicatat di log dan disembunyikan dari klien.
 *
 * Kode error sengaja sama dengan kode Firebase callable (mis. "permission-denied"), jadi
 * services, test, dan klien tidak perlu belajar kode baru setelah pindah dari Cloud Functions.
 */
import { isTallyError, type TallyErrorCode } from "@tally/core";
import { logger } from "./logger";
import type { ApiRequest } from "../http";

export type ApiErrorCode =
  | "invalid-argument"
  | "failed-precondition"
  | "unauthenticated"
  | "permission-denied"
  | "not-found"
  | "already-exists"
  | "aborted"
  | "resource-exhausted"
  | "unavailable"
  | "internal";

/** Status HTTP mengikuti pemetaan protokol callable Firebase. */
const HTTP_STATUS: Record<ApiErrorCode, number> = {
  "invalid-argument": 400,
  "failed-precondition": 400,
  unauthenticated: 401,
  "permission-denied": 403,
  "not-found": 404,
  "already-exists": 409,
  aborted: 409,
  "resource-exhausted": 429,
  unavailable: 503,
  internal: 500,
};

export class ApiError extends Error {
  constructor(
    readonly code: ApiErrorCode,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
  }

  get httpStatus(): number {
    return HTTP_STATUS[this.code];
  }
}

const TALLY_TO_API: Record<TallyErrorCode, ApiErrorCode> = {
  invalid_amount: "invalid-argument",
  empty_members: "invalid-argument",
  duplicate_member: "invalid-argument",
  unknown_member: "invalid-argument",
  sum_mismatch: "invalid-argument",
  zero_weight: "invalid-argument",
  nothing_to_settle: "failed-precondition",
  transaction_locked: "failed-precondition",
  group_closed: "failed-precondition",
  invalid_transition: "failed-precondition",
  unbalanced: "internal",
  invalid_state: "internal",
};

/** Kode gRPC 10 = ABORTED: transaksi Firestore kalah bersaing terlalu sering. */
function isContention(error: unknown): boolean {
  return typeof error === "object" && error !== null && (error as { code?: unknown }).code === 10;
}

export function toApiError(error: unknown, functionName: string): ApiError {
  if (error instanceof ApiError) return error;
  if (isTallyError(error)) {
    const code = TALLY_TO_API[error.code];
    if (code === "internal") logger.error(`${functionName}: invarian dilanggar`, { error });
    return new ApiError(code, error.message, { reason: error.code });
  }
  if (isContention(error)) {
    return new ApiError("aborted", "Banyak perubahan bersamaan di grup ini. Coba lagi.");
  }
  logger.error(`${functionName} gagal`, { error });
  return new ApiError("internal", "Terjadi kesalahan di server. Coba lagi sebentar lagi.");
}

/** Membungkus handler API agar semua error dipetakan ke ApiError. */
export function withErrors<T>(functionName: string, handler: (request: ApiRequest) => Promise<T>) {
  return async (request: ApiRequest): Promise<T> => {
    try {
      return await handler(request);
    } catch (error) {
      throw toApiError(error, functionName);
    }
  };
}
