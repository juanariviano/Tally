# Panduan setup manual

Panduan ini memakai project Firebase **Spark** dan aplikasi **Vercel Hobby** milikmu.
Gunakan [Firebase Emulator Suite](../README.md#-menjalankan-tally) untuk pengembangan lokal dengan data contoh.

## 0. Laptop

1. **pnpm** — `corepack enable pnpm` (versi dikunci di `package.json`). Lalu `pnpm install`.
2. **Java tidak wajib.** Hanya untuk emulator lokal (`pnpm emulators`, `pnpm test:emulator`,
   `pnpm test:e2e`); GitHub Actions menjalankannya otomatis. Bila perlu: Temurin 21 dari https://adoptium.net.

## 1. Firebase

1. Buat project Firebase dan daftarkan aplikasi web. Salin enam nilai konfigurasi SDK ke variabel
   `NEXT_PUBLIC_FIREBASE_*` di `apps/web/.env.local`, berdasarkan [`apps/web/.env.example`](../apps/web/.env.example).
2. Buat database Cloud Firestore dalam mode Native. Untuk deployment di Singapura, gunakan region
   Jakarta (`asia-southeast2`) bila sesuai dengan lokasi pengguna.
3. Jalankan `pnpm exec firebase login`, lalu `pnpm deploy:all --project PROJECT_ID` untuk menerapkan
   aturan akses dan indeks Firestore serta mengaktifkan login email dan tamu. Ganti `PROJECT_ID`
   dengan ID project milikmu.
4. Di Firebase Authentication → **Sign-in method**, aktifkan **Google** dan pilih email kontak untuk project.

## 2. Kunci service account (RAHASIA)

Server di Vercel memakai Firebase Admin SDK, yang butuh kunci service account.

1. Firebase Console → ⚙️ Project settings → **Service accounts** → *Firebase Admin SDK* →
   **Generate new private key** untuk mengunduh file JSON.
2. Ubah jadi satu baris base64 (di folder tempat file itu):
   ```bash
   base64 < /path/to/service-account.json | tr -d '\n'
   ```
3. Tempel ke `apps/web/.env.local` sebagai `FIREBASE_SERVICE_ACCOUNT_BASE64=…` (dan nanti ke Vercel, §5).
4. **Hapus file JSON-nya** dari laptop setelah tersimpan. Pola nama file itu sudah di `.gitignore`,
   tapi jangan pernah ditaruh di dalam repo.

Kunci ini setara akses admin penuh ke database (melewati security rules). Bila bocor: Google Cloud
Console → IAM & Admin → Service accounts → `firebase-adminsdk-…` → Keys → hapus kunci, buat baru.

## 3. Pindai Struk dengan Qwen lewat Groq

Salin pengaturan `RECEIPT_AI_*` dari [`apps/web/.env.example`](../apps/web/.env.example) dan isi
`RECEIPT_AI_API_KEY` dengan kunci dari [GroqCloud](https://console.groq.com/keys). Mulai ulang
`pnpm dev` setelah mengubah `apps/web/.env.local`. Untuk mengaktifkan pemindaian di Vercel,
isi pengaturan yang sama di sana. Biarkan kunci kosong jika hanya ingin mencatat struk secara manual.

Pemindaian mengirim foto struk ke Groq. Batas pemindaian per pengguna diatur melalui `SCAN_DAILY_LIMIT`.
Batas penggunaan dari penyedia dapat dilihat di [GroqCloud Limits](https://console.groq.com/settings/limits).

## 4. Coba lokal ke Firebase sungguhan

```bash
openssl rand -hex 32        # salin hasilnya ke CRON_SECRET di apps/web/.env.local
pnpm dev                    # http://localhost:3000 → project Firebase yang dikonfigurasi
```

Tanpa `FIREBASE_SERVICE_ACCOUNT_BASE64`, setiap aksi menulis (buat grup, catat transaksi) gagal dengan
pesan "Server belum dikonfigurasi" dan log terminal/Vercel menyebut variabel yang kurang.

## 5. Hosting di Vercel (gratis, Hobby)

1. Push file proyek ke GitHub. Simpan `.env.local` dan kunci service account di luar Git.
2. https://vercel.com → *Add New → Project* → import repo → **Root Directory: `apps/web`** (Next.js dan
   workspace pnpm terdeteksi otomatis; biarkan *Build/Install Command* default). `apps/web/vercel.json`
   sudah mengatur region **`sin1`** (Singapura, dekat Firestore Jakarta) dan cron pengingat harian.
   Node.js dikunci **22.x** lewat `engines` di `apps/web/package.json` (sama dengan CI dan `.nvmrc`).
3. Isi *Environment Variables* untuk **Production**. Untuk preview, gunakan project Firebase pengujian
   dengan kredensial terpisah. Tandai variabel dengan 🔒 sebagai **Sensitive**.

   | Variabel | Isi |
   | --- | --- |
   | `ENABLE_EXPERIMENTAL_COREPACK` | `1` — Vercel memakai pnpm persis dari `packageManager` (10.34.9); tanpa ini Vercel menebak pnpm 9 atau 10 dari lockfile |
   | `NEXT_PUBLIC_FIREBASE_*` (6 baris) | salin dari `apps/web/.env.local` |
   | `FIREBASE_SERVICE_ACCOUNT_BASE64` 🔒 | dari §2 |
   | `RECEIPT_AI_API_KEY` 🔒 | dari §3 (boleh kosong) |
   | `CRON_SECRET` 🔒 | dari §4 (`openssl rand -hex 32`) |
   | `RECEIPT_AI_*` selain kunci API | salin dari contoh konfigurasi Qwen/Groq di §3 |
   | `SCAN_DAILY_LIMIT` | batas pindai per pengguna per hari, default `20` |
   | `NEXT_PUBLIC_FIREBASE_VAPID_KEY` | dari §7 |
   | `NEXT_PUBLIC_RECAPTCHA_ENTERPRISE_SITE_KEY` | dari §8 |

4. Deploy. Setelah domain produksi tersedia, buka Firebase Console → **Authentication →
   Settings → Authorized domains → Add domain**. Tanpa ini login Google di domain Vercel ditolak
   (`auth/unauthorized-domain`). Cukup domain produksi; URL *preview* Vercel berganti tiap deploy, jadi
   login Google di preview memang tidak jalan (login email dan tamu tetap jalan).
5. Cek: Vercel → project → **Settings → Cron Jobs** menampilkan `/api/cron/reminders` (`0 2 * * *` =
   09.00 WIB; di Hobby bisa meleset sampai ±59 menit). Tombol *Run* untuk mencoba.

Paket Hobby hanya untuk pemakaian **non-komersial** (proyek pribadi Tally).

## 6. TTL untuk koleksi `rateLimits` — tidak dipakai

Kebijakan TTL Firestore butuh billing aktif (dicoba 2026-10-29: `HTTP 403 … has billing disabled`), jadi
tidak tersedia di Spark. Tidak masalah: `rateLimits` berisi satu dokumen per (aksi, uid/IP) yang ditimpa
tiap jendela waktu, sehingga jumlahnya hanya sebanyak pengguna/IP unik (ratusan dokumen kecil untuk Tally).
Field `expiresAt` tetap ditulis; bila suatu saat pindah ke Blaze, cukup tambahkan `fieldOverrides`
`{ "collectionGroup": "rateLimits", "fieldPath": "expiresAt", "ttl": true }` di `firestore.indexes.json`.

## 7. Notifikasi push (FCM, gratis di Spark)

Project settings → **Cloud Messaging** → *Web Push certificates* → **Generate key pair** → salin ke
`NEXT_PUBLIC_FIREBASE_VAPID_KEY` (`.env.local` dan Vercel). Di iPhone, notifikasi web hanya jalan setelah
Tally ditambahkan ke Layar Utama (Safari → Bagikan → Tambah ke Layar Utama), lalu diaktifkan di halaman Akun.
Push menampilkan pesan umum dan membuka kotak masuk Tally. Pengguna bisa mengaktifkan kembali push di halaman Akun setelah keluar dan masuk lagi.

### Kotak masuk Tally dan pengingat WhatsApp manual

1. Rilis aturan Firestore bersama aplikasi agar anggota bisa membuka **Notifikasi**.
2. Di **Penyelesaian**, penerima transfer atau admin bisa menekan **Ingatkan** pada transfer belum dibayar.
   Pembayar menerima notifikasi di Tally dan push jika perangkatnya terdaftar.
3. Tombol **WhatsApp manual** membuka teks pengingat yang siap dikirim. Jika pembayar sudah membagikan
   nomor WhatsApp lewat **Anggota → Ubah profil grup**, chat langsung terbuka. Jika kolom nomor kosong,
   pilih kontak di WhatsApp. Tekan **Kirim** di WhatsApp untuk menyelesaikannya.

Pemilik akun dapat melihat 20 notifikasi terbaru dari `users/{uid}/notifications`. Tally mencatat transfer baru,
perubahan status pembayaran, dan pengingat di kotak masuk.
Tiap pengingat membaca dokumen grup, transfer, dua anggota, dan perangkat push yang terdaftar. Pengingat
mencatat jadwal dan menulis kotak masuk dalam satu transaksi. Jika push gagal, notifikasi tetap muncul di Tally.

## 8. App Check (pelindung abuse, gratis s.d. 10 rb penilaian/bulan)

1. Google Cloud Console → Security → **reCAPTCHA** → *Create key* (Website; domain Vercel + `localhost`).
2. Firebase → **App Check** → web app → *reCAPTCHA Enterprise* → masukkan site key. Di Spark hanya
   tersedia ambang skor 0,1 / 0,3 / 0,5 / 0,7 / 0,9 — pakai 0,5.
3. Isi `NEXT_PUBLIC_RECAPTCHA_ENTERPRISE_SITE_KEY`. Untuk localhost: `NEXT_PUBLIC_APPCHECK_DEBUG=true`, salin
   token debug dari console peramban, daftarkan di App Check → *Manage debug tokens*.
4. Pantau metrik beberapa hari. Bila permintaan sah sudah ber-token: **Enforce** untuk Firestore di console,
   lalu `ENFORCE_APP_CHECK=true` di Vercel (server API menolak permintaan tanpa token valid) → redeploy.

## 9. CI GitHub Actions

`.github/workflows/ci.yml` menjalankan typecheck, lint, test (core + unit server), test emulator (server +
rules, dengan Java 21), dan build web. Tidak butuh secret (emulator memakai project `demo-tally`).

## 10. Cek sebelum rilis

- CI hijau; di laptop cukup `pnpm check:quick` dan `pnpm build`.
- Cek ulang kuota gratis: https://firebase.google.com/pricing dan https://vercel.com/docs/limits.
- Coba alur lengkap dengan 2 ponsel: buat grup, undang tamu, catat, settle up, tandai lunas + bukti,
  tutup grup (bukti terhapus), pastikan riwayat tetap ada.
- Firestore → Usage seminggu pertama; bandingkan dengan `docs/ARSITEKTUR.md` §5.

## Bila suatu saat pindah ke Blaze

Kode server tidak bergantung Vercel (`packages/server/src/http.ts` menerima `Request` standar), jadi bisa
dipasang di Cloud Run/Functions. Lihat ADR 0009 bagian Akibat.
