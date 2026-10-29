/**
 * Antarmuka bersama semua pembaca struk (Gemini, API bergaya OpenAI, atau stub di test).
 * services/receipts.ts hanya mengenal `ReceiptReader`, jadi penyedia bisa diganti tanpa
 * menyentuh logika kuota, pembulatan, dan validasi.
 */
import { aiReceiptSchema, type AiReceipt } from "@tally/core";
import { z } from "zod";

export interface ReceiptReader {
  read(image: Buffer, mimeType: string): Promise<AiReceipt>;
}

export class ReceiptReadError extends Error {
  constructor(
    message: string,
    readonly kind: "unavailable" | "unreadable",
  ) {
    super(message);
  }
}

/** Skema JSON untuk structured output, dibuat dari skema Zod yang sama dengan validasinya. */
export function receiptJsonSchema(): Record<string, unknown> {
  const { $schema: _ignored, ...schema } = z.toJSONSchema(aiReceiptSchema) as Record<string, unknown>;
  return schema;
}

/**
 * Teks jawaban model → struk tervalidasi Zod. Bungkus ```json … ``` (sering muncul pada model
 * open source bila structured output tidak dipatuhi) dibuang dulu; isinya tetap divalidasi.
 */
export function parseReceiptText(text: string, source: string): AiReceipt {
  const fenced = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(text.trim());
  let json: unknown;
  try {
    json = JSON.parse(fenced?.[1] ?? text);
  } catch {
    throw new ReceiptReadError(`Respons ${source} bukan JSON yang valid.`, "unreadable");
  }
  const parsed = aiReceiptSchema.safeParse(json);
  if (!parsed.success) throw new ReceiptReadError(`Respons ${source} tidak sesuai skema.`, "unreadable");
  return parsed.data;
}
