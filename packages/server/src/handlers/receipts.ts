import { scanReceiptInputSchema, type CallableOutput } from "@tally/core";
import { createReceiptReader } from "../ai/factory";
import { env } from "../config";
import { ApiError, withErrors } from "../lib/errors";
import { parseInput } from "../lib/validate";
import { assertAuth } from "../policies";
import { scanReceipt } from "../services/receipts";

export const scanReceiptHandler = withErrors("scanReceipt", async (request): Promise<CallableOutput<"scanReceipt">> => {
  const actor = assertAuth(request);
  const input = parseInput(scanReceiptInputSchema, request.data);
  const config = env();
  const apiKey = config.RECEIPT_AI_API_KEY; // env server (Sensitive di Vercel), tidak pernah dikirim ke klien
  if (!apiKey) {
    throw new ApiError("failed-precondition", "Fitur scan struk belum dikonfigurasi. Isi transaksi secara manual.");
  }
  // Penyedia salah ketik di env → Error biasa → withErrors mencatatnya dan membalas "internal".
  const reader = createReceiptReader({
    provider: config.RECEIPT_AI_PROVIDER,
    apiKey,
    model: config.RECEIPT_AI_MODEL,
    fallbackModel: config.RECEIPT_AI_FALLBACK_MODEL,
    baseUrl: config.RECEIPT_AI_BASE_URL,
    reasoningEffort: config.RECEIPT_AI_REASONING_EFFORT,
  });
  return scanReceipt(actor, input, reader, config.SCAN_DAILY_LIMIT);
});
