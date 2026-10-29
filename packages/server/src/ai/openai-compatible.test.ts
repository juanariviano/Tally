import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from "vitest";
import { openAiCompatibleReceiptReader } from "./openai-compatible";
import { RECEIPT_PROMPT } from "./prompt";
import { ReceiptReadError } from "./reader";

const receipt = {
  isReceipt: true,
  merchant: "Warung Bu Tini",
  date: "2026-10-20",
  currency: "IDR",
  items: [{ name: "Nasi goreng", quantity: 1, total: 45_000 }],
  subtotal: 45_000,
  tax: 4_500,
  service: 0,
  discount: 0,
  otherCharges: 0,
  total: 49_500,
};

const image = Buffer.from("foto-struk");
const options = {
  baseUrl: "https://api.mistral.ai/v1/",
  apiKey: "kunci-rahasia",
  model: "mistral-small-2603",
  reasoningEffort: "none",
};

/** Respons chat completions palsu dengan isi pesan `content`. */
function reply(content: unknown, finishReason = "stop") {
  return new Response(
    JSON.stringify({ choices: [{ message: { role: "assistant", content }, finish_reason: finishReason }] }),
    { status: 200, headers: { "content-type": "application/json" } },
  );
}

let fetchMock: Mock;
beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.unstubAllGlobals();
});

function sentRequest() {
  const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
  return { url, init, body: JSON.parse(String(init.body)) };
}

const read = () => openAiCompatibleReceiptReader(options).read(image, "image/jpeg");

describe("openAiCompatibleReceiptReader: permintaan", () => {
  it("mengirim prompt + foto (data URL base64) dan skema JSON ke /chat/completions", async () => {
    fetchMock.mockResolvedValue(reply(JSON.stringify(receipt)));
    await read();

    const { url, init, body } = sentRequest();
    expect(url).toBe("https://api.mistral.ai/v1/chat/completions");
    expect(init.method).toBe("POST");
    expect(init.headers).toMatchObject({ authorization: "Bearer kunci-rahasia", "content-type": "application/json" });
    expect(body.model).toBe("mistral-small-2603");
    expect(body.temperature).toBe(0);
    expect(body.messages).toEqual([
      {
        role: "user",
        content: [
          { type: "text", text: RECEIPT_PROMPT },
          { type: "image_url", image_url: { url: `data:image/jpeg;base64,${image.toString("base64")}` } },
        ],
      },
    ]);
    expect(body.response_format).toMatchObject({ type: "json_schema", json_schema: { name: "receipt", strict: true } });
    expect(body.response_format.json_schema.schema).toMatchObject({
      type: "object",
      required: expect.arrayContaining(["isReceipt", "items", "total"]),
    });
    expect(body.response_format.json_schema.schema).not.toHaveProperty("$schema");
  });

  it("mengirim reasoning_effort sesuai param", async () => {
    fetchMock.mockResolvedValue(reply(JSON.stringify(receipt)));
    await read();
    expect(sentRequest().body.reasoning_effort).toBe("none");
  });

  it("tidak mengirim reasoning_effort bila param bernilai 'omit'", async () => {
    fetchMock.mockResolvedValue(reply(JSON.stringify(receipt)));
    await openAiCompatibleReceiptReader({ ...options, reasoningEffort: "omit" }).read(image, "image/png");
    expect(sentRequest().body).not.toHaveProperty("reasoning_effort");
  });
});

describe("openAiCompatibleReceiptReader: membaca jawaban", () => {
  it("isi berupa string JSON → struk tervalidasi", async () => {
    fetchMock.mockResolvedValue(reply(JSON.stringify(receipt)));
    await expect(read()).resolves.toEqual(receipt);
  });

  it("isi berupa array potongan → hanya potongan teks yang dipakai, 'thinking' dibuang", async () => {
    const json = JSON.stringify(receipt);
    fetchMock.mockResolvedValue(
      reply([
        // Bentuk Mistral: teks penalaran di dalam `thinking`.
        { type: "thinking", thinking: [{ type: "text", text: "Totalnya {mungkin} 50 ribu" }] },
        // Penyedia lain bisa menaruhnya di `text`; tetap harus dibuang karena bukan potongan teks.
        { type: "reasoning", text: "{\"total\": 50000}" },
        { type: "text", text: json.slice(0, 20) },
        { type: "text", text: json.slice(20) },
      ]),
    );
    await expect(read()).resolves.toEqual(receipt);
  });

  it("JSON yang dibungkus ```json … ``` tetap terbaca", async () => {
    fetchMock.mockResolvedValue(reply("```json\n" + JSON.stringify(receipt) + "\n```"));
    await expect(read()).resolves.toEqual(receipt);
  });
});

describe("openAiCompatibleReceiptReader: kegagalan", () => {
  it("HTTP error (mis. 429 kuota habis) → 'unavailable', tanpa membocorkan kunci API", async () => {
    fetchMock.mockResolvedValue(new Response('{"message":"Rate limit exceeded"}', { status: 429 }));
    const result = read();
    await expect(result).rejects.toBeInstanceOf(ReceiptReadError);
    await expect(result).rejects.toMatchObject({ kind: "unavailable", message: expect.stringContaining("429") });
    await expect(result).rejects.not.toMatchObject({ message: expect.stringContaining("kunci-rahasia") });
  });

  it("bukan JSON → 'unreadable'", async () => {
    fetchMock.mockResolvedValue(reply("Maaf, saya tidak bisa membaca struk ini."));
    await expect(read()).rejects.toMatchObject({ kind: "unreadable" });
  });

  it("JSON yang tidak sesuai skema → 'unreadable'", async () => {
    fetchMock.mockResolvedValue(reply(JSON.stringify({ ...receipt, total: "empat puluh ribu" })));
    await expect(read()).rejects.toMatchObject({ kind: "unreadable" });
  });

  it("isi kosong → 'unreadable'", async () => {
    fetchMock.mockResolvedValue(reply(""));
    await expect(read()).rejects.toMatchObject({ kind: "unreadable" });
  });

  it("jawaban terpotong batas token (finish_reason 'length') → 'unreadable' walau JSON-nya kebetulan valid", async () => {
    fetchMock.mockResolvedValue(reply(JSON.stringify(receipt), "length"));
    await expect(read()).rejects.toMatchObject({ kind: "unreadable" });
  });
});
