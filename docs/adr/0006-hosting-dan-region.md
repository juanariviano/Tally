# ADR 0006 — Region Jakarta, hosting web Vercel (default)

**Status:** diperbarui oleh [ADR 0009](0009-backend-vercel-tanpa-blaze.md): Functions & Storage tidak dipakai; server API
jalan di Vercel region `sin1` (Singapura), Firestore tetap `asia-southeast2`. · **Konteks:** CLAUDE.md §3, §11.

- Functions, Firestore, dan Storage di `asia-southeast2` (Jakarta) — dekat pengguna. Region Firestore
  tidak bisa diubah setelah dibuat.
- Web di Vercel (default CLAUDE.md). Aplikasi tidak memakai fitur server khusus Vercel, jadi Firebase App
  Hosting tetap mungkin; langkahnya ada di SETUP-MANUAL.
- `cacheComponents` Next 16 dipertahankan (bawaan): kerangka statis + Activity untuk menyimpan state
  antarhalaman; listener Firestore dibersihkan saat rute tersembunyi.
