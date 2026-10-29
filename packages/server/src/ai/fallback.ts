/**
 * Model cadangan: bila model utama penuh/timeout (umum di tier gratis Gemini pada jam sibuk),
 * coba sekali lagi dengan model lain. Error "unreadable" (foto buram, bukan struk, JSON salah)
 * TIDAK dicoba ulang: masalahnya di foto, dan percobaan ulang hanya menghabiskan kuota.
 * Hasil cadangan tetap melewati validasi yang sama (Zod + checkReceipt → needsReview).
 */
import { ReceiptReadError, type ReceiptReader } from "./reader";

/** "unavailable" = HTTP error / kuota / timeout / jaringan; selain "unreadable" boleh dicoba ulang. */
function isRetryable(error: unknown): boolean {
  return !(error instanceof ReceiptReadError && error.kind === "unreadable");
}

export function withFallback(primary: ReceiptReader, fallback: ReceiptReader): ReceiptReader {
  return {
    async read(image, mimeType) {
      try {
        return await primary.read(image, mimeType);
      } catch (primaryError) {
        if (!isRetryable(primaryError)) throw primaryError;
        try {
          return await fallback.read(image, mimeType);
        } catch (fallbackError) {
          if (!isRetryable(fallbackError)) throw fallbackError;
          throw new ReceiptReadError(`Utama: ${String(primaryError)} | Cadangan: ${String(fallbackError)}`, "unavailable");
        }
      }
    },
  };
}
