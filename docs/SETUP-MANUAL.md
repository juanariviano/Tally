# Panduan setup manual

Langkah yang butuh akunmu sendiri (Firebase, Google AI Studio, Vercel, GitHub) dan tidak bisa dikerjakan
dari kode. Semuanya **gratis tanpa kartu**: Firebase tetap di paket **Spark**, server API jalan di **Vercel
Hobby** (ADR 0009). Urutkan dari atas. Perintah `firebase` dijalankan lewat `pnpm exec firebase …`.

## Status (per 2026-10-29)

Sudah dikerjakan lewat Firebase MCP: project **`tally-id`** (Spark), Firestore Native **asia-southeast2**
(delete protection aktif), Auth (Google, Email/Password, Anonymous), web app "Tally Web" + enam baris
`NEXT_PUBLIC_FIREBASE_*` di `apps/web/.env.local`, `.firebaserc` → `tally-id`, rules & indeks ter-deploy.
Sudah kamu kerjakan: §2 (kunci service account), §3 (kunci Gemini), §4 (uji lokal + `CRON_SECRET`).
Sisa: §11 → §5 (GitHub lalu Vercel), lalu §7–§8 bila perlu.

## 0. Laptop

1. **pnpm** — `corepack enable pnpm` (versi dikunci di `package.json`). Lalu `pnpm install`.
2. **Java tidak wajib.** Hanya untuk emulator lokal (`pnpm emulators`, `pnpm test:emulator`,
   `pnpm test:e2e`); GitHub Actions menjalankannya otomatis. Bila perlu: Temurin 21 dari https://adoptium.net.

## 1. Firebase (sudah) — yang tidak dipakai

Jangan upgrade ke Blaze; tidak dibutuhkan. **Cloud Functions, Cloud Storage, Secret Manager, dan
ekstensi tidak dipakai** (semuanya wajib Blaze). Penulisan data lewat `/api` di Vercel; foto bukti bayar
disimpan kecil di Firestore dan **dihapus otomatis saat grup ditutup**.

## 2. Kunci service account (RAHASIA)

Server di Vercel memakai Firebase Admin SDK, yang butuh kunci service account.

1. Firebase Console → ⚙️ Project settings → **Service accounts** → *Firebase Admin SDK* →
   **Generate new private key** → file `tally-id-firebase-adminsdk-….json` terunduh.
2. Ubah jadi satu baris base64 (di folder tempat file itu):
   ```bash
   base64 -i tally-id-firebase-adminsdk-*.json | tr -d '\n' | pbcopy   # tersalin ke clipboard
   ```
3. Tempel ke `apps/web/.env.local` sebagai `FIREBASE_SERVICE_ACCOUNT_BASE64=…` (dan nanti ke Vercel, §5).
4. **Hapus file JSON-nya** dari laptop setelah tersimpan. Pola nama file itu sudah di `.gitignore`,
   tapi jangan pernah ditaruh di dalam repo.

Kunci ini setara akses admin penuh ke database (melewati security rules). Bila bocor: Google Cloud
Console → IAM & Admin → Service accounts → `firebase-adminsdk-…` → Keys → hapus kunci, buat baru.

## 3. Kunci API untuk scan struk (RAHASIA, opsional)

https://aistudio.google.com → *Get API key* → *Create API key*. Bila diminta memilih project, buat
project baru (mis. `tally-ai-free`) dan pastikan labelnya **tier gratis**. Isi `RECEIPT_AI_API_KEY` di
`apps/web/.env.local` (dan Vercel). Kosong = tombol scan menampilkan "belum dikonfigurasi"; aplikasi
lainnya tetap jalan. Kuota gratis Gemini kecil dan per project (ADR 0008); model utama `gemini-3.5-flash` dengan cadangan
`gemini-3.5-flash-lite` bila sedang penuh. Ganti penyedia/model lewat `RECEIPT_AI_*` (contoh di
`apps/web/.env.example`, ADR 0007).

### Alternatif gratis dengan Groq

Qwen 3.8 27B mendukung input foto dan structured output. Buat kunci di [GroqCloud](https://console.groq.com/keys),
lalu isi pengaturan berikut di `apps/web/.env.local` dan mulai ulang `pnpm dev`.

```dotenv
RECEIPT_AI_API_KEY=isi_dengan_kunci_groq
RECEIPT_AI_PROVIDER=openai-compatible
RECEIPT_AI_BASE_URL=https://api.groq.com/openai/v1
RECEIPT_AI_MODEL=qwen/qwen3.8-27b
RECEIPT_AI_FALLBACK_MODEL=none
RECEIPT_AI_REASONING_EFFORT=none
```

Reader memakai satu penyedia dan satu kunci per konfigurasi. `none` pada model cadangan mencegah
reader mengirim ID model Gemini ke Groq. Cek kuota organisasi di [GroqCloud Limits](https://console.groq.com/settings/limits).
Batas token berlaku bersama batas request. Setiap foto Qwen memakai 2.048 token input sebelum prompt dan jawaban.
[Batas API](https://console.groq.com/docs/rate-limits) · [Dukungan foto](https://console.groq.com/docs/vision)

## 4. Coba lokal ke Firebase sungguhan

```bash
openssl rand -hex 32        # salin hasilnya ke CRON_SECRET di apps/web/.env.local
pnpm dev                    # http://localhost:3000 → Auth & Firestore tally-id, API di /api
```

Tanpa `FIREBASE_SERVICE_ACCOUNT_BASE64`, setiap aksi menulis (buat grup, catat transaksi) gagal dengan
pesan "Server belum dikonfigurasi" dan log terminal/Vercel menyebut variabel yang kurang.

## 5. Hosting di Vercel (gratis, Hobby)

1. Push repo ke GitHub (kamu yang commit — lihat §11).
2. https://vercel.com → *Add New → Project* → import repo → **Root Directory: `apps/web`** (Next.js dan
   workspace pnpm terdeteksi otomatis; biarkan *Build/Install Command* default). `apps/web/vercel.json`
   sudah mengatur region **`sin1`** (Singapura, dekat Firestore Jakarta) dan cron pengingat harian.
   Node.js dikunci **22.x** lewat `engines` di `apps/web/package.json` (sama dengan CI dan `.nvmrc`).
3. *Environment Variables* (Production + Preview). Centang **Sensitive** untuk yang bertanda 🔒:

   | Variabel | Isi |
   | --- | --- |
   | `ENABLE_EXPERIMENTAL_COREPACK` | `1` — Vercel memakai pnpm persis dari `packageManager` (10.34.9); tanpa ini Vercel menebak pnpm 9 atau 10 dari lockfile |
   | `NEXT_PUBLIC_FIREBASE_*` (6 baris) | salin dari `apps/web/.env.local` |
   | `FIREBASE_SERVICE_ACCOUNT_BASE64` 🔒 | dari §2 |
   | `RECEIPT_AI_API_KEY` 🔒 | dari §3 (boleh kosong) |
   | `CRON_SECRET` 🔒 | dari §4 (`openssl rand -hex 32`) |
   | `RECEIPT_AI_PROVIDER`, `RECEIPT_AI_MODEL`, `RECEIPT_AI_FALLBACK_MODEL`, `SCAN_DAILY_LIMIT` | opsional, default `gemini`, `gemini-3.5-flash`, `gemini-3.5-flash-lite`, `20` |
   | `RECEIPT_AI_BASE_URL`, `RECEIPT_AI_REASONING_EFFORT` | untuk penyedia OpenAI-compatible, lihat §3 |
   | `NEXT_PUBLIC_FIREBASE_VAPID_KEY` | dari §7 |
   | `NEXT_PUBLIC_RECAPTCHA_ENTERPRISE_SITE_KEY` | dari §8 |

4. Deploy. Setelah domain jadi (mis. `tally-id.vercel.app`): Firebase Console → **Authentication →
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

## 11. Urutan commit yang disarankan (kamu yang menjalankan)

Repo ini belum `git init`. Saran commit kecil, satu perubahan logis per commit:

```bash
git init && git branch -M main
git add package.json pnpm-workspace.yaml pnpm-lock.yaml tsconfig.base.json .gitignore .editorconfig .nvmrc && git commit -m "chore: kerangka workspace pnpm"
git add packages/core && git commit -m "feat(core): logika uang, split, saldo, settle up, skema gambar + property test invarian 1-9"
git add firebase.json .firebaserc firestore.rules firestore.indexes.json tests/rules && git commit -m "feat(rules): security rules Firestore (termasuk bukti bayar) + test emulator"
git add packages/server && git commit -m "feat(server): API di Vercel — verifikasi token, policies, services dalam transaksi, AI struk, hapus bukti saat tutup grup"
git add design-system && git commit -m "docs(design): design system Tally (ui-ux-pro-max + penyesuaian)"
git add apps/web && git commit -m "feat(web): aplikasi Next.js — auth, grup, transaksi, settle up, landing, route /api"
git add docs README.md .github && git commit -m "docs: arsitektur, ADR 0001-0010, panduan setup, CI"
```

Pastikan `git status` tidak memuat `.env.local`, `*firebase-adminsdk*.json`, atau `.env` (sudah diabaikan).

## 12. (Opsional) Sentry

Di `apps/web`: `npx @sentry/wizard@latest -i nextjs`. Log server sudah terstruktur (JSON per baris) dan
terbaca di Vercel → project → **Logs**.

## Bila suatu saat pindah ke Blaze

Kode server tidak bergantung Vercel (`packages/server/src/http.ts` menerima `Request` standar), jadi bisa
dipasang di Cloud Run/Functions. Lihat ADR 0009 bagian Akibat.
