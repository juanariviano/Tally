# ADR 0007 — Pembaca struk: API bergaya OpenAI, default Mistral Small 4

**Status:** diterima (2026-10-29); **default Mistral digantikan [ADR 0008](0008-ai-struk-default-gemini.md)**
karena paket gratis Mistral tidak lagi mengaktifkan API key. Reader OpenAI-compatible di bawah tetap
dipakai sebagai pilihan. · **Konteks:** CLAUDE.md §3 (penyedia AI "putuskan nanti"), §2.5, §11.

## Keputusan

- Default pembaca struk: **Mistral Small 4** (`mistral-small-2603`, multimodal) di paket gratis
  "Experiment" Mistral, lewat `functions/src/ai/openai-compatible.ts`.
- Reader-nya generik untuk `POST {baseUrl}/chat/completions` bergaya OpenAI, jadi Groq, OpenRouter,
  atau Ollama cukup diganti lewat `functions/.env`. Gemini tetap ada (`RECEIPT_AI_PROVIDER=gemini`).
- Satu secret `RECEIPT_AI_API_KEY` untuk penyedia yang aktif. Semua secret yang dideklarasikan fungsi
  wajib ada saat deploy; satu secret berarti tidak perlu mengisi kunci penyedia yang tidak dipakai.
- Model dikunci versinya (`mistral-small-2603`), bukan alias `-latest`, agar perilaku tidak berubah diam-diam.
- `reasoning_effort: "none"`: membaca struk tidak butuh penalaran panjang; lebih cepat dan hemat token.
  Nilai `omit` untuk penyedia yang tidak mengenal parameter ini.

## Alasan

- Kuota gratis Mistral per akun (sekitar 1 permintaan/detik, ~1 miliar token/bulan per model menurut
  panduan pihak ketiga, cek angka resminya di console): tidak berebut kapasitas seperti model `:free` di
  OpenRouter. Lebih dari cukup untuk kuota Tally (20 scan/pengguna/hari).
- Data struk tidak dianggap sensitif oleh pemilik proyek. Paket gratis Mistral mensyaratkan data boleh
  dipakai untuk training. Bila ini berubah, pindah ke paket berbayar atau penyedia lain lewat `.env`.
- Tanpa dependensi baru: `fetch` bawaan Node 22, sama dengan reader Gemini.

## Detail API yang dipakai (dicek 2026-10-29)

Sumber: dokumentasi Mistral dan model di SDK resmi `mistralai/client-ts` (dibuat otomatis dari spesifikasi API).

- `response_format: { type: "json_schema", json_schema: { name, schema, strict } }`. Mistral menjamin
  JSON sesuai skema dalam mode ini, tetapi halaman *known limitations* Small 4 memberi catatan bahwa
  kepatuhan skema tidak selalu dijamin. Karena itu hasil **tetap** divalidasi ulang dengan Zod + `checkReceipt`.
- `image_url` menerima string atau `{ url }`. Dipakai `{ url: "data:<mime>;base64,..." }` (bentuk OpenAI)
  agar penyedia lain juga menerimanya.
- Isi jawaban bisa string **atau array potongan** (`text`, `thinking`, ...). Hanya potongan `text` yang dipakai.
- `finish_reason: "length"` (terpotong batas token) ditolak walau JSON-nya valid: item di belakang bisa hilang.

## Konsekuensi

- Kegagalan apa pun (HTTP error, kuota habis 429, timeout 45 detik, JSON rusak) berakhir sebagai
  "tidak terbaca" / "layanan bermasalah" dan pengguna mengisi manual. Tidak ada data AI yang tersimpan otomatis.
- Pemindaian nyata pertama setelah deploy adalah uji integrasi sungguhan (unit test memakai `fetch` palsu).
  Bila gagal, lihat log `scanReceipt` di Cloud Logging.
- Akurasi belum diukur. Sebelum dipakai luas, bandingkan dengan Gemini pada set foto struk nyata
  (CLAUDE.md tahap 2).
