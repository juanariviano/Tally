/**
 * Pembaca struk lewat API bergaya OpenAI: `POST {baseUrl}/chat/completions`. Default-nya Mistral
 * (ADR 0007); Groq, OpenRouter, atau Ollama cukup dengan mengganti RECEIPT_AI_BASE_URL dan
 * RECEIPT_AI_MODEL. Tanpa SDK tambahan: `fetch` bawaan Node 22.
 *
 * Structured output: `response_format: json_schema` dari skema Zod yang sama dengan Gemini.
 * Mistral menjamin JSON sesuai skema dalam mode ini, tetapi hasilnya TETAP divalidasi ulang,
 * karena penyedia lain belum tentu mematuhinya.
 *
 * Dokumentasi: https://docs.mistral.ai/api/endpoint/chat
 */
import { RECEIPT_PROMPT } from "./prompt";
import { parseReceiptText, receiptJsonSchema, ReceiptReadError, type ReceiptReader } from "./reader";

export interface OpenAiCompatibleOptions {
  /** Mis. https://api.mistral.ai/v1 (tanpa /chat/completions). */
  baseUrl: string;
  apiKey: string;
  model: string;
  /** Dikirim sebagai `reasoning_effort`; "omit" = tidak dikirim (untuk penyedia yang tidak mengenalnya). */
  reasoningEffort: string;
  timeoutMs?: number;
}

/** Isi jawaban bisa string ATAU array potongan (teks dan "thinking" milik model reasoning). */
type MessageContent = string | { type?: string; text?: string }[] | null;

interface ChatCompletionResponse {
  choices?: { message?: { content?: MessageContent }; finish_reason?: string }[];
}

/** Hanya potongan `text` yang dipakai; potongan `thinking` (catatan penalaran model) dibuang. */
function messageText(content: MessageContent | undefined): string {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  return content.map((chunk) => (chunk.type === "text" ? (chunk.text ?? "") : "")).join("");
}

export function openAiCompatibleReceiptReader(options: OpenAiCompatibleOptions): ReceiptReader {
  const url = `${options.baseUrl.replace(/\/+$/, "")}/chat/completions`;
  return {
    async read(image, mimeType) {
      const response = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${options.apiKey}` },
        body: JSON.stringify({
          model: options.model,
          temperature: 0,
          messages: [
            {
              role: "user",
              content: [
                { type: "text", text: RECEIPT_PROMPT },
                { type: "image_url", image_url: { url: `data:${mimeType};base64,${image.toString("base64")}` } },
              ],
            },
          ],
          response_format: {
            type: "json_schema",
            json_schema: { name: "receipt", schema: receiptJsonSchema(), strict: true },
          },
          ...(options.reasoningEffort === "omit" ? {} : { reasoning_effort: options.reasoningEffort }),
        }),
        signal: AbortSignal.timeout(options.timeoutMs ?? 45_000),
      });
      if (!response.ok) {
        throw new ReceiptReadError(
          `${options.model} HTTP ${response.status}: ${(await response.text()).slice(0, 300)}`,
          "unavailable",
        );
      }
      const choice = ((await response.json()) as ChatCompletionResponse).choices?.[0];
      // Terpotong batas token → JSON bisa kehilangan item di belakang; jangan dipakai.
      if (choice?.finish_reason === "length") {
        throw new ReceiptReadError(`Respons ${options.model} terpotong (batas token).`, "unreadable");
      }
      const text = messageText(choice?.message?.content);
      if (!text) {
        throw new ReceiptReadError(`Respons ${options.model} kosong (${choice?.finish_reason ?? "tanpa pilihan"}).`, "unreadable");
      }
      return parseReceiptText(text, options.model);
    },
  };
}
