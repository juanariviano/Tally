import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from "vitest";
import { createReceiptReader } from "./factory";

const receipt = {
  isReceipt: true,
  merchant: null,
  date: null,
  currency: "IDR",
  items: [{ name: "Es teh", quantity: 2, total: 16_000 }],
  subtotal: 16_000,
  tax: 0,
  service: 0,
  discount: 0,
  otherCharges: 0,
  total: 16_000,
};

const config = {
  apiKey: "kunci",
  model: "model-uji",
  baseUrl: "https://api.mistral.ai/v1",
  reasoningEffort: "none",
};

let fetchMock: Mock;
beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.unstubAllGlobals();
});

const calledUrl = () => String(fetchMock.mock.calls[0]?.[0]);

describe("createReceiptReader", () => {
  it("'openai-compatible' → memanggil {baseUrl}/chat/completions", async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(receipt) }, finish_reason: "stop" }] })),
    );
    await createReceiptReader({ ...config, provider: "openai-compatible" }).read(Buffer.from("x"), "image/jpeg");
    expect(calledUrl()).toBe("https://api.mistral.ai/v1/chat/completions");
  });

  it("'gemini' → memanggil generateContent milik Gemini dengan model dari param", async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(receipt) }] } }] })),
    );
    await createReceiptReader({ ...config, provider: "gemini" }).read(Buffer.from("x"), "image/jpeg");
    expect(calledUrl()).toBe("https://generativelanguage.googleapis.com/v1beta/models/model-uji:generateContent");
  });

  it("penyedia yang tidak dikenal ditolak dengan pesan yang menyebut param-nya", () => {
    expect(() => createReceiptReader({ ...config, provider: "qwen" })).toThrow(/RECEIPT_AI_PROVIDER/);
  });
});

describe("createReceiptReader dengan model cadangan", () => {
  const ok = () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(receipt) }] } }] }));
  const modelOf = (call: unknown[]) => /models\/([^:]+):/.exec(String(call[0]))?.[1];

  it("model utama 503 → model cadangan dipanggil, urutannya utama lalu cadangan", async () => {
    fetchMock.mockResolvedValueOnce(new Response('{"error":{"code":503}}', { status: 503 })).mockResolvedValueOnce(ok());
    const reader = createReceiptReader({ ...config, provider: "gemini", model: "utama", fallbackModel: "cadangan" });
    await expect(reader.read(Buffer.from("x"), "image/jpeg")).resolves.toEqual(receipt);
    expect(fetchMock.mock.calls.map(modelOf)).toEqual(["utama", "cadangan"]);
  });

  it("'none' atau sama dengan model utama → tanpa cadangan (satu panggilan saja)", async () => {
    for (const fallbackModel of ["none", "utama"]) {
      fetchMock.mockReset();
      fetchMock.mockResolvedValue(new Response('{"error":{"code":503}}', { status: 503 }));
      const reader = createReceiptReader({ ...config, provider: "gemini", model: "utama", fallbackModel });
      await expect(reader.read(Buffer.from("x"), "image/jpeg")).rejects.toMatchObject({ kind: "unavailable" });
      expect(fetchMock).toHaveBeenCalledTimes(1);
    }
  });
});
