<div align="center">

<img src="src/app/icon.svg" alt="Logo Tally" width="64" height="64">

# @tally/web

**Aplikasi Next.js untuk mencatat pengeluaran dan melunasi transfer grup.**

[Menjalankan](#-menjalankan-aplikasi) · [Struktur](#-struktur-aplikasi) · [Browser](#-dukungan-browser) · [Keamanan](#-kebijakan-keamanan-konten)

</div>

## 🚀 Menjalankan aplikasi

Jalankan perintah pengembangan dan pengujian dari akar repositori. README utama
menjelaskan cara memulai dengan Firebase Emulator Suite atau project Firebase
sendiri. [Cara menjalankan Tally](../../README.md#-menjalankan-tally)

Antarmuka memakai Tailwind CSS dan komponen shadcn/ui berbasis Radix. Motion
menangani animasi, sedangkan React Hook Form dan Zod menangani formulir.

## 🗂️ Struktur aplikasi

```text
apps/web/
├── e2e/
│   ├── alur-utama.spec.ts       # Grup, undangan, pengeluaran, dan pelunasan
│   ├── kalkulator.spec.ts       # Kalkulator pembagian struk
│   └── web-platform.spec.ts     # Perilaku antarmuka lintas browser
├── public/
│   └── firebase-messaging-sw.js # Service worker untuk notifikasi push
├── src/
│   ├── app/                     # Halaman, aset aplikasi, dan Route Handler
│   ├── components/              # Antarmuka, form, dan navigasi
│   ├── hooks/                   # Sesi, listener Firestore, tema, dan antrean offline
│   └── lib/                     # Firebase, format tanggal, gambar, dan fungsi pendukung
├── .env.example                 # Contoh konfigurasi lokal dan produksi
├── AGENTS.md
├── README.md
├── components.json              # Konfigurasi shadcn/ui
├── next.config.ts               # Konfigurasi Next.js dan header HTTP
├── package.json
├── playwright.config.ts
└── vercel.json                  # Region sin1 dan jadwal pengingat
```

<details>
<summary><b>Halaman dan rute API</b></summary>

```text
src/app/
├── (app)/                       # Area aplikasi setelah masuk
│   ├── akun/                    # Profil, notifikasi, dan tema
│   ├── notifikasi/              # Kotak masuk dan status sudah dibaca
│   └── groups/                  # Daftar grup
│       ├── page.tsx
│       └── [groupId]/           # Ringkasan dan navigasi dalam grup
│           ├── anggota/         # Anggota, metode pembayaran, dan undangan
│           ├── pengaturan/      # Nama, pengingat, tutup, dan hapus grup
│           ├── settle/          # Pelunasan
│           ├── transaksi/       # Daftar transaksi
│           │   ├── [txId]/      # Rincian transaksi
│           │   │   └── ubah/    # Edit transaksi
│           │   └── baru/        # Form catat pengeluaran
│           ├── layout.tsx
│           └── page.tsx
├── (auth)/
│   ├── daftar/
│   ├── lupa-sandi/
│   └── masuk/
├── api/
│   ├── [fn]/                    # POST /api/{fn} → @tally/server
│   └── cron/
│       └── reminders/           # GET /api/cron/reminders
├── join/
│   └── [token]/                 # Pratinjau undangan dan akses tamu
├── pwa-icon/
│   └── [size]/                  # Ikon aplikasi berdasarkan ukuran
├── globals.css
├── icon.svg
├── landing.css
├── layout.tsx
├── manifest.ts
└── page.tsx                     # Beranda dan kalkulator pembagian struk
```

</details>

<details>
<summary><b>Komponen, hooks, dan utilitas</b></summary>

```text
src/
├── components/
│   ├── app/                     # Bingkai aplikasi dan navigasi grup
│   ├── auth/                    # Aksi autentikasi
│   ├── brand/                   # Logo
│   ├── feedback/                # Status penyimpanan, kosong, gagal, dan offline
│   ├── groups/                  # Form buat grup
│   ├── landing/                 # Beranda, demo struk, dan kalkulator
│   ├── layout/                  # Header, panel, dan transisi halaman
│   ├── members/                 # Avatar, undangan, dan edit anggota
│   ├── money/                   # Format nominal dan tampilan saldo
│   ├── motion/                  # Animasi antarmuka
│   ├── settle/                  # Kartu transfer dan konfirmasi bayar
│   ├── transactions/            # Form dan daftar transaksi
│   ├── ui/                      # Komponen shadcn/ui
│   ├── ui-extra/                # Kontrol UI tambahan Tally
│   └── providers.tsx            # Provider aplikasi
├── hooks/
│   ├── use-group.tsx            # Saldo, anggota, dan transfer grup
│   ├── use-notifications.tsx    # Kotak masuk dan jumlah pesan belum dibaca
│   ├── use-outbox.tsx           # Pengiriman ulang antrean transaksi
│   └── use-transactions.ts      # Listener transaksi Firestore
└── lib/
    ├── firebase/
    │   ├── callable.ts          # Pemanggil API bertipe
    │   ├── client.ts            # Firebase SDK untuk peramban
    │   └── config.ts            # Project cloud atau emulator
    ├── images.ts                # Kompres struk dan foto bukti bayar
    ├── messaging.ts             # Notifikasi push
    └── outbox.ts                # Penyimpanan antrean lokal
```

</details>

## 🌐 Dukungan browser

Target minimum Tally adalah Chrome dan Edge 111, Firefox 128, serta Safari
dan Safari iOS 16.4. CI menjalankan smoke test di Chromium, Firefox, dan WebKit
dengan profil iPhone. Versi browser yang dipakai mengikuti versi Playwright
di repositori. [Konfigurasi Playwright](playwright.config.ts)

## 🔒 Kebijakan keamanan konten

Content Security Policy (CSP) membatasi pengiriman formulir ke origin Tally.
Kebijakan ini juga memblokir elemen `<base>`, plugin, dan penyematan halaman.

Uji `script-src` dalam mode report-only sebelum memberlakukannya. Periksa Google
Sign-In, App Check, dan skrip inline Next.js untuk hidrasi serta streaming.
[Konfigurasi header](next.config.ts) · [Arsitektur Tally](../../docs/ARSITEKTUR.md)
