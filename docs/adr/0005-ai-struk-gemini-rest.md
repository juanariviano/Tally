# ADR 0005 — Pembaca struk: Gemini lewat REST + structured output, tanpa SDK tambahan

**Status:** diterima; Gemini tetap default (lihat [ADR 0007](0007-ai-struk-openai-compatible-mistral.md)
untuk penyedia lain dan [ADR 0008](0008-ai-struk-default-gemini.md)). Param `GEMINI_API_KEY` /
`GEMINI_MODEL` di bawah sudah diganti `RECEIPT_AI_API_KEY` / `RECEIPT_AI_MODEL`.
· **Konteks:** CLAUDE.md §3 (penyedia "putuskan nanti"), §2.5.

- `functions/src/ai/gemini.ts` memanggil `models/{model}:generateContent` dengan `fetch` bawaan Node 22,
  `responseMimeType: application/json` dan `responseJsonSchema` yang dibuat dari skema Zod
  (`z.toJSONSchema(aiReceiptSchema)`). Tidak menambah dependensi besar (Genkit / Vercel AI SDK).
- Model diatur lewat param `GEMINI_MODEL` (default `gemini-3.8-flash`); kunci di Secret Manager.
- Hasil selalu divalidasi ulang di server (Zod + `checkReceipt`) dan tidak pernah disimpan otomatis.
- Antarmuka `ReceiptReader` memudahkan mengganti penyedia atau memasang stub di test.
