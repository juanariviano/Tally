/**
 * Memilih pembaca struk dari env RECEIPT_AI_* (apps/web/.env.local / env Vercel). Ganti penyedia
 * cukup ubah env lalu deploy ulang; kode lain hanya mengenal antarmuka `ReceiptReader`.
 *
 * Dengan model cadangan, batas waktu dibagi agar total ≤ 50 detik (maxDuration API 60 detik):
 * utama 30 detik, cadangan 20 detik. Tanpa cadangan, utama boleh 45 detik.
 */
import { withFallback } from "./fallback";
import { geminiReceiptReader } from "./gemini";
import { openAiCompatibleReceiptReader } from "./openai-compatible";
import type { ReceiptReader } from "./reader";

export interface ReceiptAiConfig {
  provider: string;
  apiKey: string;
  model: string;
  /** "none" (atau sama dengan `model`) = tanpa cadangan. */
  fallbackModel?: string;
  baseUrl: string;
  reasoningEffort: string;
}

function readerFor(config: ReceiptAiConfig, model: string, timeoutMs: number): ReceiptReader {
  switch (config.provider) {
    case "openai-compatible":
      return openAiCompatibleReceiptReader({ ...config, model, timeoutMs });
    case "gemini":
      return geminiReceiptReader(config.apiKey, model, timeoutMs);
    default:
      throw new Error(`RECEIPT_AI_PROVIDER tidak dikenal: "${config.provider}" (pilih openai-compatible atau gemini).`);
  }
}

export function createReceiptReader(config: ReceiptAiConfig): ReceiptReader {
  const fallback = config.fallbackModel;
  if (!fallback || fallback === "none" || fallback === config.model) return readerFor(config, config.model, 45_000);
  return withFallback(readerFor(config, config.model, 30_000), readerFor(config, fallback, 20_000));
}
