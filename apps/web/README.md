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
