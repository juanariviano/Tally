<div align="center">

<img src="apps/web/src/app/icon.svg" alt="Logo Tally" width="88" height="88">

# Tally

**Catat pengeluaran grup dan lihat siapa perlu membayar siapa.**<br>
Untuk teman kos, teman perjalanan, dan siapa pun yang berbagi tagihan.

![Next.js 16](https://img.shields.io/badge/Next.js-16-171717?logo=nextdotjs&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white)
![Firebase](https://img.shields.io/badge/Firebase-Auth%20%2B%20Firestore-DD2C00?logo=firebase&logoColor=white)
![Tailwind CSS 4](https://img.shields.io/badge/Tailwind%20CSS-4-087EA4?logo=tailwindcss&logoColor=white)
![pnpm](https://img.shields.io/badge/pnpm-workspace-225A47?logo=pnpm&logoColor=white)

[Cara kerja](#-cara-kerja) · [Mulai](#-menjalankan-tally) · [Data contoh](#-coba-dengan-data-contoh) · [API](#-api) · [Pengujian](#-pengujian) · [Keamanan](#-akses-dan-penyimpanan-data) · [Struktur repo](#-struktur-repositori)

</div>

## 🧭 Cara kerja

Catat siapa yang membayar dan siapa yang ikut menanggung. Tally memperbarui saldo
anggota dan menyusun daftar transfer saat admin memulai pelunasan. Teman yang
menerima tautan undangan bisa bergabung sebagai tamu dengan mengisi nama.

| Kebutuhan | Yang bisa kamu lakukan |
| --- | --- |
| Bagi tagihan | Bagi rata, bayar sendiri, bebankan ke satu orang, isi nominal per orang, atau bagi per item struk. |
| Catat dari struk | Pindai foto dengan Qwen 3.8 27B lewat Groq setelah mengatur kunci API. Periksa hasilnya sebelum menyimpan transaksi. |
| Catat saat offline | Simpan pengeluaran di antrean lokal. Tally mengirimkannya saat koneksi kembali. |
| Lunasi transfer | Di bagian **Belum lunas**, anggota melihat transfer yang perlu dibayar atau diterima. Admin melihat semua transfer yang belum lunas. Penerima bisa mengonfirmasi setelah pembayar menandai sudah transfer. |
| Ingatkan pembayar | Penerima atau admin bisa mengirim notifikasi Tally atau membuka draf pesan dengan **WhatsApp manual**. |
| Cek kotak masuk | Buka **Notifikasi** untuk melihat pengingat dan perubahan status pembayaran. Angka di navigasi menghitung pesan yang belum dibaca dari 20 pesan terbaru. |

```mermaid
flowchart LR
    Web["Peramban · Next.js"] -->|"Baca sesuai aturan akses"| DB[("Firestore")]
    DB -.->|Pembaruan realtime| Web
    Web -->|"POST /api/{fn}"| API["Next.js Route Handler · Vercel"]
    API --> Server["@tally/server · validasi dan otorisasi"]
    Server --> Core["@tally/core · pembagian dan saldo"]
    Server -->|Tulis transaksi dan saldo| DB
```

Tally memakai Firebase Auth dan Firestore. Server memperbarui transaksi dan saldo
ringkas dalam satu transaksi Firestore. Peramban menerima perubahan lewat listener
dan menyimpan data sesi di memori untuk penggunaan offline. Untuk menyimpan data dan
draf antar sesi di perangkat pribadi, aktifkan **Akun → Perangkat tepercaya**.
Deployment proyek memakai Firebase Spark dan Vercel Hobby.
[Arsitektur Tally](docs/ARSITEKTUR.md) · [Keputusan hosting](docs/adr/0009-backend-vercel-tanpa-blaze.md)

<details>
<summary><b>Aturan pembagian dan pelunasan</b></summary>

- Tally menyimpan semua nominal sebagai bilangan bulat rupiah.
- Metode sisa terbesar menjaga jumlah bagian sama dengan total. Urutan bergabung
  menentukan siapa yang mendapat sisa jika bobotnya sama. Rp100.000 dibagi tiga
  menjadi Rp33.334, Rp33.333, dan Rp33.333.
- Pajak, biaya layanan, dan diskon struk mengikuti proporsi subtotal tiap anggota.
- Pelunasan memasangkan anggota yang paling banyak berutang dengan anggota yang
  paling banyak berhak menerima. Untuk `n` anggota, algoritme greedy menghasilkan
  paling banyak `n − 1` transfer. Mencari jumlah transfer minimum secara global
  merupakan masalah NP-hard.

[Implementasi pembagian](packages/core/src/split.ts) · [Implementasi pelunasan](packages/core/src/settle.ts)

</details>

## 🚀 Menjalankan Tally

Gunakan Node.js 22 dan pnpm sesuai versi di [`package.json`](package.json). Setelah mengkloning repositori ini, jalankan semua perintah dari folder proyek.

```bash
corepack enable pnpm
pnpm install --frozen-lockfile
```

### Dengan emulator Firebase

Gunakan mode ini untuk pengembangan dan pengujian di localhost. Firebase Emulator
memakai project lokal `demo-tally` dan memerlukan Java 21.

1. Jalankan Auth dan Firestore Emulator di terminal pertama.

   ```bash
   pnpm emulators
   ```

2. Setelah emulator siap, isi data contoh dari terminal lain.

   ```bash
   pnpm seed
   ```

3. Jalankan aplikasi, lalu buka [localhost:3000](http://localhost:3000).

   ```bash
   pnpm dev:emulator
   ```

### Dengan project Firebase sendiri

Jika `apps/web/.env.local` belum ada, buat dari contoh konfigurasi.

```bash
cp apps/web/.env.example apps/web/.env.local
```

Isi variabel Firebase dan kunci service account di file itu, lalu jalankan aplikasi.
Panduan setup menjelaskan cara mendapatkan nilainya dan menyiapkan deploy ke Vercel.
[Panduan setup manual](docs/SETUP-MANUAL.md)

```bash
pnpm dev
```

> [!IMPORTANT]
> `pnpm dev` membaca dan menulis ke proyek Firebase yang kamu konfigurasi. Jika App Check diwajibkan, Firestore dapat menolak akses dari localhost. Gunakan `pnpm dev:emulator` untuk menguji grup dan notifikasi dengan data lokal.

<details>
<summary><b>Konfigurasi fitur dan App Check</b></summary>

| Variabel | Kegunaan |
| --- | --- |
| `RECEIPT_AI_*` | Penyedia, model, dan kunci API untuk memindai struk. |
| `NEXT_PUBLIC_FIREBASE_VAPID_KEY` | Notifikasi push melalui Firebase Cloud Messaging (FCM). |
| `NEXT_PUBLIC_RECAPTCHA_ENTERPRISE_SITE_KEY` | Site key reCAPTCHA Enterprise yang terdaftar di Firebase App Check untuk domain produksi. |
| `ENFORCE_APP_CHECK` | Set `true` di Vercel Production untuk mewajibkan token App Check pada API. Pengaturan Cloud Firestore ada di Firebase Console. |
| `CRON_SECRET` | Autentikasi job pengingat di Vercel. |

[Lihat semua variabel di .env.example](apps/web/.env.example)

</details>

## 🧪 Coba dengan data contoh

1. Masuk dengan email `juan@contoh.id` dan kata sandi `tally123` di emulator.
2. Buka **Liburan Bali 2026**, pilih **Catat**, lalu ketik `Es kelapa 60rb` sebagai judul.
   Tally membaca `60rb` sebagai Rp60.000 dan mengisi nominalnya.
3. Simpan pengeluaran dan lihat perubahannya di **Ringkasan**.
4. Buka **Pelunasan** untuk melihat transfer yang menunggu konfirmasi. Buka
   **Anggota** untuk membuat tautan undangan.
5. Buka **Notifikasi** dan pilih pesan yang belum dibaca untuk melihat angka di
   navigasi berkurang.

## 🔌 API

Operasi aplikasi memakai `POST /api/{fn}` dengan body JSON. Saat `ENFORCE_APP_CHECK=true`, API mewajibkan token di header `X-Firebase-AppCheck`. Endpoint yang memerlukan login juga memakai token ID Firebase di header `Authorization: Bearer`.
Server mengembalikan `{ result }` saat berhasil. Jika gagal, respons berisi
`{ error: { code, message } }` dan bisa menyertakan `details`. `previewInvite` bisa
dipanggil sebelum login untuk menampilkan undangan.

| Operasi | Contoh endpoint |
| --- | --- |
| Grup dan anggota | `createGroup`, `addMember`, `closeGroup`, `deleteGroup` |
| Undangan | `createInvite`, `previewInvite`, `joinGroup` |
| Transaksi dan struk | `addTransaction`, `updateTransaction`, `deleteTransaction`, `scanReceipt` |
| Pelunasan | `settleUp`, `markSettlementPaid`, `confirmSettlement`, `rejectSettlement` |
| Notifikasi dan pengingat manual | `markNotificationRead`, `sendSettlementReminder` |
| Pengingat terjadwal | `GET /api/cron/reminders` dengan `CRON_SECRET` |

[Daftar handler](packages/server/src/handlers/index.ts) · [Tipe input dan output](packages/core/src/api.ts)

## ✅ Pengujian

| Perintah | Yang dijalankan |
| --- | --- |
| `pnpm check:quick` | Typecheck, lint, dan tes unit. |
| `pnpm test` | Tes logika uang, property test, dan tes unit server dengan Vitest dan fast-check. |
| `pnpm test:emulator` | Tes integrasi server dan aturan akses Firestore di emulator. |
| `pnpm check` | Pemeriksaan cepat dan pengujian emulator. |
| `pnpm build` | Build produksi Next.js. |
| `pnpm test:e2e` | Tes Playwright dengan emulator, data contoh, dan aplikasi yang sedang berjalan. |
| `pnpm audit --prod` | Cek advisori yang diketahui pada dependensi produksi. |

Untuk menjalankan Playwright secara lokal, jalankan emulator dengan Java 21, isi data contoh, lalu jalankan aplikasi seperti di bagian [Dengan emulator Firebase](#dengan-emulator-firebase). Playwright memakai Google Chrome untuk proyek ponsel lokal. Pasang Firefox dan WebKit sebelum menjalankan tes lintas browser.

```bash
pnpm --filter @tally/web exec playwright install firefox webkit
pnpm test:e2e
```

`pnpm deploy:rules --project PROJECT_ID` menerapkan aturan akses dan indeks Firestore.
`pnpm deploy:all --project PROJECT_ID` juga mengaktifkan login email dan tamu.
Aktifkan login Google di Firebase Console. [Panduan setup Firebase](docs/SETUP-MANUAL.md#1-firebase)
[Konfigurasi CI](.github/workflows/ci.yml) · [Konfigurasi Playwright](apps/web/playwright.config.ts)

## 🔒 Akses dan penyimpanan data

- Aturan Firestore membatasi pembacaan data grup ke anggota. Penulisan data grup
  lewat API, sementara perubahan nama akun sendiri diizinkan oleh aturan Firestore.
- Untuk lingkungan produksi, wajibkan App Check di Firebase Console untuk Cloud Firestore dan set `ENFORCE_APP_CHECK=true` untuk API Tally. Server memeriksa identitas pengguna, skema permintaan, dan peran anggota sebelum menulis.
- Token undangan punya masa berlaku, bisa dicabut, dan disimpan sebagai hash.
  Tautan klaim terikat pada keanggotaan saat dibuat dan hanya bisa dipakai sekali.
  Klaim ulang hanya untuk anggota biasa dengan akun tamu yang masih bisa diverifikasi.
- Kotak masuk hanya dapat dibaca oleh pemilik akun. Push menampilkan pesan umum,
  sementara rincian pembayaran tersedia di kotak masuk. Logout membersihkan draf lokal dan
  menonaktifkan push di perangkat tersebut.
- Foto struk dikirim ke penyedia pemindaian saat diminta. Tally menyimpan rincian
  transaksi yang kamu konfirmasi.
- Pembayar, penerima, dan admin bisa membuka foto bukti bayar hingga 700 KB dari
  server. Foto tidak masuk cache persisten dan dihapus saat grup ditutup. Admin
  dapat menghapus grup yang sudah ditutup beserta riwayatnya.
- Simpan kunci service account, kunci pemindaian, dan `CRON_SECRET` di variabel
  lingkungan server. [Aturan akses Firestore](firestore.rules) · [Detail keamanan](docs/ARSITEKTUR.md)

## 🗂️ Struktur repositori

```text
Tally/
├── .github/
│   └── workflows/
│       └── ci.yml              # Pemeriksaan dan build di GitHub Actions
├── apps/
│   └── web/                    # Aplikasi Next.js dan tes Playwright
├── docs/
│   ├── adr/                    # Catatan keputusan arsitektur
│   ├── ARSITEKTUR.md
│   ├── KEPUTUSAN.md
│   └── SETUP-MANUAL.md
├── packages/
│   ├── core/                   # Logika uang dan kontrak API
│   └── server/                 # API, autentikasi, dan layanan Firestore
├── tests/
│   └── rules/                  # Tes aturan akses Firestore
├── .editorconfig
├── .gitignore
├── .nvmrc                      # Versi Node.js
├── README.md
├── firebase.json               # Konfigurasi Firebase dan emulator
├── firestore.indexes.json
├── firestore.rules
├── package.json                # Perintah workspace
├── pnpm-lock.yaml
├── pnpm-workspace.yaml
└── tsconfig.base.json
```

[Pohon rute, komponen, dan utilitas web](apps/web/README.md#-struktur-aplikasi)

<details>
<summary><b>Paket inti, server, dan tes Firestore</b></summary>

```text
packages/
├── core/
│   └── src/
│       ├── testing/            # Generator data untuk property test
│       ├── api.ts              # Kontrak endpoint
│       ├── balances.ts         # Saldo bersih anggota
│       ├── ledger.ts           # Perubahan saldo ringkas dan urutan transaksi
│       ├── money.ts            # Aritmetika bilangan bulat rupiah
│       ├── schemas.ts          # Skema validasi bersama
│       ├── settle.ts           # Penyusunan transfer
│       └── split.ts            # Pembagian beban
└── server/
    ├── scripts/
    │   └── seed.ts             # Akun dan grup contoh untuk emulator
    ├── src/
    │   ├── ai/                 # Penyedia dan validasi pemindaian struk
    │   ├── handlers/           # Pemetaan endpoint dan validasi permintaan
    │   ├── lib/                # Firebase Admin SDK, gambar, token, dan logging
    │   ├── policies/           # Pemeriksaan akses anggota dan admin
    │   ├── services/           # Operasi bisnis dan transaksi Firestore
    │   ├── http.ts             # Adapter HTTP dan verifikasi token
    │   └── index.ts            # Titik masuk paket server
    └── test/                   # Tes integrasi melalui emulator
```

```text
tests/
└── rules/
    ├── env.ts
    ├── firestore.rules.test.ts
    └── vitest.config.ts
```

</details>

## 📚 Dokumentasi

| Dokumen | Isi |
| --- | --- |
| [Arsitektur](docs/ARSITEKTUR.md) | Alur penulisan, model data Firestore, dan pemeriksaan akses. |
| [Panduan setup](docs/SETUP-MANUAL.md) | Firebase, Vercel, pemindaian struk, dan notifikasi. |
| [Catatan keputusan](docs/KEPUTUSAN.md) | Ringkasan keputusan produk dan teknis. |
| [Aplikasi web](apps/web/README.md) | Pohon rute dan komponen, dukungan browser, dan kebijakan keamanan konten. |
