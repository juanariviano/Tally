# @tally/web

Aplikasi Next.js Tally. Cara menjalankan, perintah, dan arsitektur ada di [README root](../../README.md)
dan [docs/ARSITEKTUR.md](../../docs/ARSITEKTUR.md).

- `src/app/` — rute (landing, `(auth)`, `(app)/groups/[groupId]/…`, `join/[token]`)
- `src/app/api/` — Route Handler: `[fn]/route.ts` (semua endpoint → `@tally/server`) dan `cron/reminders` (Vercel Cron)
- `src/components/` — UI (shadcn di `components/ui`), komponen uang, transaksi, settle up
- `src/hooks/` — listener Firestore (`use-group`, `use-transactions`), auth, outbox
- `src/lib/firebase/` — inisialisasi klien, emulator, pemanggil API bertipe (`callable.ts`)
- `src/lib/images.ts` — kompres foto struk & bukti bayar, buka bukti dari Firestore
- `vercel.json` — region `sin1` dan jadwal cron
- `e2e/` — test Playwright

## Dukungan browser

Target minimum Tally adalah Chrome dan Edge 111+, Firefox 128+, serta Safari dan Safari iOS 16.4+,
mengikuti irisan dukungan Next.js dan Tailwind CSS 4. CI menjalankan smoke test dengan Chromium,
Firefox, serta WebKit dengan profil iPhone. Versi browser yang dibundel Playwright mengikuti versi
Playwright yang dipakai proyek.

## Content Security Policy

CSP membatasi target submit form ke origin Tally serta memblokir elemen `<base>`, plugin, dan embedding.
Sebelum menegakkan `script-src`, validasi kebijakan di preview lewat report-only pada alur Google Sign-In
dan App Check. Kebijakan itu juga perlu mencakup skrip inline yang dipakai Next.js untuk hidrasi
halaman statis dan streaming.
