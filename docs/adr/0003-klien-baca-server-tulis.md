# ADR 0003 — Klien membaca lewat listener, semua penulisan lewat callable

**Status:** diterima; sejak [ADR 0009](0009-backend-vercel-tanpa-blaze.md) "callable" = endpoint `POST /api/<nama>` di Vercel
(identitas dari token ID yang diverifikasi `verifyIdToken`), dan bukti bayar dibuka dari Firestore
(`settlementProofs`, dijaga firestore.rules), bukan Storage. · **Konteks:** CLAUDE.md §3, §4, §7.

- Klien membaca Firestore langsung (realtime + cache offline) dengan query yang selalu dibatasi grup + `limit`.
- Semua penulisan data grup lewat Cloud Functions callable: identitas dari `request.auth`, validasi Zod,
  `policies/`, `runTransaction`. Rules menolak semua penulisan klien kecuali `users/{uid}.name`.
- Data yang hanya boleh dilihat admin (daftar undangan) dibaca lewat callable, bukan rules.
- Bukti bayar dibuka dengan `getBlob` (melewati storage.rules), tidak dengan download URL publik.

Harga yang dibayar: penulisan butuh jaringan ke Functions (diatasi outbox untuk transaksi baru — ADR 0004)
dan cold start. Keuntungannya: aturan uang hanya ada di satu tempat dan bisa diuji.
