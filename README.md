# Tally

Asisten pengeluaran bersama untuk grup (teman kos, teman sewa, teman trip). Anggota mencatat siapa
membayar apa; Tally menghitung siapa berutang ke siapa — termasuk PB1, service, dan diskon yang dibagi
proporsional — lalu membuat daftar transfer yang bisa ditandai lunas. Teman tanpa akun cukup membuka
tautan undangan dan mengisi nama.

**Stack:** Next.js 16 (App Router + Route Handler) di **Vercel** · Tailwind 4 + shadcn/ui (Radix) · Motion ·
React Hook Form + Zod · Firebase **paket Spark gratis** (Auth, Firestore, Cloud Messaging, App Check) +
Firebase Admin SDK · Vitest + fast-check · Firebase Emulator Suite · Playwright · pnpm workspace.

> Semuanya gratis tanpa kartu: tidak ada Cloud Functions, Cloud Storage, atau Secret Manager
> ([ADR 0009](docs/adr/0009-backend-vercel-tanpa-blaze.md)). Langkah yang butuh akun (service account,
> Vercel, VAPID, App Check) ada di **[docs/SETUP-MANUAL.md](docs/SETUP-MANUAL.md)**.

## Arsitektur singkat

```
 Peramban (Next.js, "use client")                      Firestore (asia-southeast2, Jakarta)
 ┌──────────────────────────────────┐   listener      ┌──────────────────────────────────────┐
 │ hooks/use-group, use-transactions│◄────────────────│ rules: hanya anggota baca, klien tidak│
 │  (onSnapshot + cache offline)    │                 │ bisa menulis data grup                │
 │                                  │                 └──────────────────▲───────────────────┘
 │ lib/firebase/callable.ts ────────┼── POST /api/<nama>                 │ runTransaction
 │ lib/outbox.ts (antrean offline)  │   Bearer ID token ┌────────────────┴─────────────────────┐
 └──────────────────────────────────┘   (+App Check)    │ Vercel sin1: app/api/[fn]/route.ts   │
                                                        │ packages/server: http.ts (verifikasi │
                                                        │ token) → handlers/ → policies/ +     │
                                                        │ services/ → @tally/core (logika uang)│
                                                        └──────────────────────────────────────┘
```

- **Klien hanya membaca** Firestore (listener realtime). **Semua penulisan lewat `/api`**; satu-satunya
  pengecualian: `users/{uid}.name` milik sendiri.
- Setiap endpoint: token ID diverifikasi (`verifyIdToken`) → identitas dari token, bukan body → validasi
  Zod (skema bersama) → `runTransaction` (baca grup + anggota → periksa `policies/` → hitung dengan
  `@tally/core` → tulis).
- Saldo tidak dihitung dari semua transaksi: dokumen `summary/balances` diperbarui di transaksi Firestore
  yang sama dengan penulisan transaksi (invarian 8 membuktikan selalu sama dengan hitung ulang).
- Foto struk hanya dibaca AI lalu dibuang. Foto bukti bayar (≤ 700 KB) disimpan di Firestore, hanya
  untuk pembayar/penerima/admin, dan **dihapus saat grup ditutup** agar kuota tidak penuh.
- Admin bisa menghapus grup yang sudah ditutup lewat **Pengaturan grup**. Grup hilang dari daftar
  semua anggota dan riwayatnya dihapus permanen.

Detail lengkap, tabel titik kritis keamanan per endpoint, dan perkiraan biaya: **[docs/ARSITEKTUR.md](docs/ARSITEKTUR.md)**.

## Struktur repo

```
apps/web/            Next.js: halaman, komponen UI, hooks listener, outbox offline, app/api (Route Handler)
packages/server/     Server: http.ts, handlers/, policies/, services/, ai/, test/ (emulator)
packages/core/       Logika murni: money, split, balances, settle, ledger, schemas (100% dites)
tests/rules/         Test firestore.rules (emulator)
design-system/tally/ MASTER.md (ui-ux-pro-max + penyesuaian)
docs/                Arsitektur, ADR, keputusan, panduan setup manual
firestore.rules · firestore.indexes.json · firebase.json · apps/web/vercel.json
```

## Menjalankan di laptop (langsung ke Firebase)

Prasyarat: **Node 22**, **pnpm** (`corepack enable`), dan langkah §2–§4 di
[docs/SETUP-MANUAL.md](docs/SETUP-MANUAL.md) (kunci service account di `apps/web/.env.local`). Java
**tidak** dibutuhkan.

```bash
pnpm install
pnpm dev            # http://localhost:3000 → Firebase sungguhan (tally-id), API di /api
```

Alur harian:
- Ubah **web** atau **server** (`apps/web`, `packages/server`, `packages/core`) → langsung terlihat di `pnpm dev`;
  produksi ter-deploy otomatis saat push ke GitHub (Vercel).
- Ubah **rules/indeks** → `pnpm deploy:rules`.
- Push ke GitHub → CI menjalankan semua test, termasuk test server & rules di emulator.

Catatan: data yang kamu buat saat mencoba adalah data sungguhan di project itu.

### Opsional: emulator lokal (butuh Java 21)

```bash
pnpm emulators        # terminal 1 — Auth + Firestore, UI di http://localhost:4000
pnpm seed             # terminal 2 — data contoh; masuk dengan juan@contoh.id / tally123
pnpm dev:emulator     # terminal 3 — Next.js (klien + API) ke emulator
```

## Perintah

| Perintah | Isi | Butuh Java? |
| --- | --- | --- |
| `pnpm dev` | Next.js (klien + API) ke Firebase sungguhan | Tidak |
| `pnpm deploy:rules` / `deploy:all` | Deploy rules & indeks (+ konfigurasi Auth) ke project aktif | Tidak |
| `pnpm check:quick` | typecheck + lint + test (core + unit server) | Tidak |
| `pnpm test` | Logika uang + property test (invarian 1–9) + unit server (token, App Check, gambar, AI) | Tidak |
| `pnpm build` | Build produksi Next.js | Tidak |
| `pnpm test:emulator` | Test integrasi server (otorisasi, konkurensi, bukti bayar) + security rules | Ya (CI menjalankannya) |
| `pnpm check` | check:quick + test:emulator (sama dengan CI) | Ya |
| `pnpm test:e2e` | Playwright terhadap emulator + data contoh | Ya |

Status 2026-10-29: hijau semua — 90 test core, 34 unit server, 37 test integrasi server, 15 test rules,
`next build`, dan 3 test e2e.

## Aturan uang (ringkas)

Semua nominal integer rupiah. Pembagian memakai *largest remainder* dengan tie-break urutan bergabung,
jadi jumlah bagian selalu tepat sama dengan total (Rp100.000 ÷ 3 = 33.334 + 33.333 + 33.333).
Pajak/service/diskon dibagi proporsional ke subtotal masing-masing (Rp45.000 dari subtotal Rp250.000
pada struk Rp288.750 → Rp51.975). Settle up memakai greedy — paling banyak n−1 transfer, **bukan**
jaminan jumlah transfer minimum mutlak (masalah itu NP-hard).

## Keamanan (ringkas)

Lapisan pertama: server (`packages/server`: verifikasi token, `policies/`). Lapisan kedua: security rules.
Token undangan 256 bit, hanya hash-nya yang disimpan, kedaluwarsa & bisa dicabut. App Check, rate limit
per pengguna/IP, gambar diperiksa magic bytes-nya. Rahasia (kunci service account, kunci AI, secret cron)
hanya di env server Vercel, tidak pernah `NEXT_PUBLIC_*`, tidak pernah di repo (`.env*` dan
`*firebase-adminsdk*.json` diabaikan git).
