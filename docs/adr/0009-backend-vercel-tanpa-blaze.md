# ADR 0009 — Backend di Vercel (Route Handler + Admin SDK), Firebase tetap paket Spark

**Status:** diterima (2026-10-29), diputuskan Juan · **Menggantikan:** ADR 0001 (bundel core ke Functions),
sebagian ADR 0003 dan 0006 · **Konteks:** CLAUDE.md §3, §4, §7.

## Masalah

Juan ingin semuanya gratis tanpa kartu. Di paket Spark tidak tersedia: **Cloud Functions** (seluruh
penulisan Tally lewat sini), **Cloud Storage** (sejak 3 Feb 2026 wajib Blaze, termasuk bucket default),
Secret Manager, fungsi terjadwal, dan ekstensi (Trigger Email). Auth, Firestore, FCM, dan rules tetap ada.

## Keputusan

- Kode server pindah utuh ke **`packages/server`** (`@tally/server`): `policies/`, `services/` (tetap
  `runTransaction`), `ai/`, dan semua test. `firebase-functions` diganti `lib/errors.ts` (`ApiError`, kode
  error sama), `lib/logger.ts` (JSON per baris), dan `config.ts` (env divalidasi Zod).
- Satu titik masuk: **`apps/web/src/app/api/[fn]/route.ts`** (POST) → `http.ts`:
  1. nama endpoint harus ada di tabel `handlers/index.ts` (`satisfies Record<CallableName, …>`);
  2. App Check diverifikasi Admin SDK (wajib bila `ENFORCE_APP_CHECK=true`);
  3. **(a) identitas**: `Authorization: Bearer <ID token>` diverifikasi `verifyIdToken`. Token salah → 401,
     handler tidak dipanggil. Ini pengganti `request.auth` yang dulu diisi platform Functions.
- Klien: `call()` memakai `fetch('/api/<nama>')` dengan tipe `CallableMap` yang sama; outbox (ADR 0004)
  tidak berubah. Rules tidak berubah: klien hanya membaca, server menulis.
- Vercel Hobby, region **`sin1`** (Singapura, dekat Firestore Jakarta), `maxDuration` 60 detik untuk API.
- Rahasia di env Vercel (tandai *Sensitive*): `FIREBASE_SERVICE_ACCOUNT_BASE64`, `RECEIPT_AI_API_KEY`,
  `CRON_SECRET`. Tidak pernah `NEXT_PUBLIC_*`, tidak pernah di repo. ESLint melarang `@tally/server` dan
  `firebase-admin` diimpor di luar `src/app/api/**`.
- Pengingat: **Vercel Cron** `0 2 * * *` (09.00 WIB; di Hobby meleset s.d. ±59 menit) → `/api/cron/reminders`,
  dilindungi `CRON_SECRET` (dibandingkan waktu-konstan; secret kosong selalu ditolak). Email cadangan dihapus.
- Tanpa Storage:
  - **Foto struk** dikirim base64 di body (maks 3 MB, di bawah batas body 4,5 MB Vercel), dibaca AI, lalu
    dibuang. `receiptPath` dihapus dari transaksi.
  - **Bukti bayar** (maks 700 KB, dikecilkan di perangkat) disimpan di `groups/{g}/settlementProofs/{id}`
    sebagai bytes, ditulis di transaksi yang sama dengan status lunas. Rules: hanya pembayar, penerima,
    atau admin yang boleh `get`; `list` dan tulis ditolak.
  - Server memeriksa **magic bytes** (`lib/images.ts`): label `mimeType` dari klien tidak dipercaya.
- **Tutup grup menghapus semua foto bukti** (permintaan Juan, agar kuota 1 GiB tidak penuh). Riwayat
  transaksi & transfer tetap. Ditandai `proofsPurged: false` di transaksi penutupan, dihapus per batch
  setelahnya; bila terputus, cron melanjutkan. Bukti baru ditolak untuk grup tertutup. UI memperingatkan
  di dialog tutup grup dan di form bukti bayar.

## Akibat

- Biaya Rp0 selama di bawah kuota gratis Firestore (50 rb baca, 20 rb tulis per hari, 1 GiB) dan Vercel Hobby.
- **Kunci service account = akses admin penuh**, disimpan sebagai env. Bila bocor: hapus kunci di Google
  Cloud Console (IAM → Service accounts → Keys), buat baru. Penguatan berikutnya: Vercel OIDC + Workload
  Identity Federation (tanpa kunci jangka panjang).
- Hobby hanya untuk pemakaian non-komersial. Bila Tally jadi produk, pertimbangkan Vercel Pro atau kembali
  ke Blaze (kode server tidak bergantung Vercel; adapter `http.ts` menerima `Request` standar).
- Verifikasi token, App Check, dan parsing body sekarang tanggung jawab kita → diuji di `src/http.test.ts`
  (termasuk uji mutasi). Bukti uji: 37 test integrasi + 15 test rules di emulator, uji asap HTTP dengan
  `next start`, dan e2e Playwright.
