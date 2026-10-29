# ADR 0008 — Default pembaca struk kembali ke Gemini (tier gratis)

**Status:** diterima (2026-10-29), diputuskan Juan · **Menggantikan:** default di ADR 0007 (reader
OpenAI-compatible tetap dipakai sebagai pilihan) · **Konteks:** CLAUDE.md §3, §11.

## Apa yang terjadi

Saat membuat kunci, console Mistral menampilkan *"Your organization is on the Free plan. Upgrade to
activate your API keys"*. Paket gratis Mistral tidak lagi mengaktifkan API key; laporan pengguna lain
dengan banner yang sama muncul sekitar Oktober 2026, dan dokumentasi resmi Mistral saling bertentangan.
Riset untuk ADR 0007 memakai panduan pihak ketiga yang ternyata sudah usang.

## Keputusan

- `RECEIPT_AI_PROVIDER=gemini`, `RECEIPT_AI_MODEL=gemini-3.8-flash`, kunci dari Google AI Studio di secret
  `RECEIPT_AI_API_KEY`. Tidak ada perubahan kode: hanya default params dan `functions/.env`.
- Mistral (berbayar, perkiraan Rp15–35 per scan) atau penyedia lain tetap bisa dipakai dengan
  `RECEIPT_AI_PROVIDER=openai-compatible` (lihat ADR 0007).

## Risiko yang diterima

- **Kuota gratis Gemini kecil dan tidak dipublikasikan.** Pengukuran pihak ketiga menyebut sekitar
  20 permintaan/hari per project untuk Gemini 3.8 Flash. Kuota scan per pengguna (`SCAN_DAILY_LIMIT`)
  tidak melindungi dari batas ini karena batasnya per project, bukan per pengguna. Bila habis, scan
  gagal dengan "layanan bermasalah" dan pengguna mengisi manual. Cek angka sebenarnya di AI Studio.
- **Tier gratis memakai prompt untuk meningkatkan produk Google** (Indonesia tidak dikecualikan).
  Diterima karena data struk dianggap tidak sensitif.
- **Jebakan biaya:** kunci AI Studio terikat ke project Google Cloud. Project yang billing-nya aktif
  (mis. `tally-id` setelah Blaze) masuk tier berbayar. Buat kunci di project terpisah tanpa billing dan
  pastikan AI Studio menampilkan label tier gratis untuk project itu.

## Kapan ditinjau ulang

Bila kuota harian sering habis pada pemakaian nyata (minggu 4), pindah ke penyedia berbayar lewat `.env`.

## Pembaruan 2026-10-29 — model utama & cadangan (diuji dengan struk nyata)

Struk Alfamart (2 item, diskon, PPN termasuk harga) dibaca langsung lewat `geminiReceiptReader`:

| Model | Waktu | Hasil |
| --- | --- | --- |
| `gemini-3.8-flash` | timeout 45 detik (juga HTTP 503 "high demand") | gagal — tier gratis sedang penuh |
| `gemini-3.5-flash` | 7–16 detik | tepat; `checkReceipt` lolos |
| `gemini-3.5-flash-lite` | 2–4 detik | kadang salah baca harga item; `checkReceipt` menandai `needsReview` |

Keputusan: `RECEIPT_AI_MODEL=gemini-3.5-flash` (batas 30 detik) dengan `RECEIPT_AI_FALLBACK_MODEL=gemini-3.5-flash-lite`
(batas 20 detik) lewat `ai/fallback.ts`: cadangan hanya dipakai bila utama penuh/timeout/HTTP error, tidak
untuk foto yang tidak terbaca. Total ≤ 50 detik (`maxDuration` 60). Saat utama gagal, satu scan memakai
2 permintaan kuota Gemini. Ulangi pengukuran ini dengan set foto struk nyata sebelum mengganti model.
