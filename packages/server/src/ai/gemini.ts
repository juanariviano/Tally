/**
 * Klien Gemini minimal lewat REST (`fetch` bawaan Node 22) — tanpa SDK tambahan.
 * Memakai structured output: `responseMimeType: application/json` + `responseJsonSchema`
 * yang dibuat dari skema Zod (`z.toJSONSchema`). Hasilnya tetap divalidasi ulang dengan Zod.
 * Dipakai bila RECEIPT_AI_PROVIDER=gemini (ADR 0005, 0007).
 *
 * Dokumentasi: https://ai.google.dev/api/generate-content
 */
import { RECEIPT_PROMPT } from "./prompt";
import { parseReceiptText, receiptJsonSchema, ReceiptReadError, type ReceiptReader } from "./reader";

interface GenerateContentResponse {
  candidates?: { content?: { parts?: { text?: string }[] }; finishReason?: string }[];
  promptFeedback?: { blockReason?: string };
}

export function geminiReceiptReader(apiKey: string, model: string, timeoutMs = 45_000): ReceiptReader {
  return {
    async read(image, mimeType) {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
      const response = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": apiKey },
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [{ inline_data: { mime_type: mimeType, data: image.toString("base64") } }, { text: RECEIPT_PROMPT }],
            },
          ],
          generationConfig: {
            temperature: 0,
            responseMimeType: "application/json",
            responseJsonSchema: receiptJsonSchema(),
          },
        }),
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!response.ok) {
        throw new ReceiptReadError(`Gemini HTTP ${response.status}: ${(await response.text()).slice(0, 300)}`, "unavailable");
      }
      const payload = (await response.json()) as GenerateContentResponse;
      const text = payload.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
      if (!text) {
        const reason = payload.promptFeedback?.blockReason ?? payload.candidates?.[0]?.finishReason ?? "kosong";
        throw new ReceiptReadError(`Respons Gemini kosong (${reason}).`, "unreadable");
      }
      return parseReceiptText(text, "Gemini");
    },
  };
}
