# ADR 0001 — Membundel `packages/core` ke Cloud Functions dengan esbuild

**Status:** digantikan [ADR 0009](0009-backend-vercel-tanpa-blaze.md) — Cloud Functions tidak dipakai lagi; `packages/server`
di-transpilasi Next.js (`transpilePackages`), jadi tidak perlu bundel terpisah. · **Konteks:** CLAUDE.md §4, §11.

## Masalah
`functions/` memakai `@tally/core` dari workspace pnpm. Saat deploy, Firebase mengunggah folder
`functions/` lalu Cloud Build menjalankan `npm install` dari `functions/package.json`. npm tidak mengenal
protokol `workspace:` maupun `catalog:`, dan paket workspace tidak ikut terunggah.

## Keputusan
- `functions/build.mjs` membundel `src/index.ts` menjadi satu file `lib/index.js` (CommonJS, Node 22).
  `@tally/core` di-*alias* ke sumbernya dan ikut dibundel bersama zod.
- `firebase-functions` dan `firebase-admin` tetap eksternal (dipasang Cloud Build dari `dependencies`).
- `functions/package.json` hanya berisi versi semver biasa — tanpa `workspace:`/`catalog:`.
- `firebase.json` menjalankan build sebagai `predeploy` dan mengabaikan `src/`, test, dan peta sumber.
- Test (Vitest) dan typecheck memakai alias/`paths` yang sama.

## Akibat
Satu artefak yang sama dipakai emulator dan produksi. Ukuran bundel ±0,8 MB. Bila menambah dependensi
runtime yang berat atau ber-binary, jadikan eksternal dan tambahkan ke `dependencies`.
