/**
 * Kesalahan domain Tally. `code` stabil (dipakai Functions untuk memetakan ke HttpsError),
 * `message` berbahasa Indonesia dan aman ditampilkan ke pengguna.
 */
export type TallyErrorCode =
  | "invalid_amount"
  | "empty_members"
  | "duplicate_member"
  | "unknown_member"
  | "sum_mismatch"
  | "zero_weight"
  | "unbalanced"
  | "nothing_to_settle"
  | "transaction_locked"
  | "group_closed"
  /** Perubahan status transfer yang tidak sah (mis. konfirmasi tanpa klaim). Kesalahan pengguna, bukan bug. */
  | "invalid_transition"
  | "invalid_state";

export class TallyError extends Error {
  readonly code: TallyErrorCode;

  constructor(code: TallyErrorCode, message: string) {
    super(message);
    this.name = "TallyError";
    this.code = code;
  }
}

export function isTallyError(error: unknown): error is TallyError {
  return error instanceof TallyError;
}
