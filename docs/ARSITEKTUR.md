# Arsitektur Tally

Dokumen ini untuk memahami — dan menjelaskan ke interviewer — desain sistem, autentikasi, penyimpanan
data, dan alur data Tally. Setiap bagian merujuk ke file nyata.

## 0. Topologi (ADR 0009 — semua gratis: Firebase Spark + Vercel Hobby)

```
Peramban (Next.js, "use client")
  ├─ BACA  : listener Firestore langsung (realtime + cache offline), dijaga firestore.rules
  └─ TULIS : POST /api/<nama>  + Authorization: Bearer <ID token Firebase> + X-Firebase-AppCheck
               │  apps/web/src/app/api/[fn]/route.ts   (Vercel, region sin1 Singapura)
               ▼
           packages/server: http.ts (verifyIdToken, App Check, JSON) → handlers/ (Zod)
                            → services/ (policies + runTransaction) → @tally/core (logika murni)
               ▼
           Firestore asia-southeast2 (Admin SDK melewati rules; rules = lapisan kedua)
Vercel Cron 09.00 WIB → /api/cron/reminders (CRON_SECRET): pengingat FCM + hapus bukti grup tertutup
```

Tidak ada Cloud Functions, Cloud Storage, atau Secret Manager (semuanya wajib Blaze). Rahasia ada di env
Vercel; foto struk tidak disimpan; foto bukti bayar disimpan kecil di Firestore dan dihapus saat grup ditutup.

## 1. Alur data satu transaksi (contoh: "Nasi padang 85rb", bagi rata)

1. **Form** (`apps/web/src/components/transactions/transaction-form.tsx`) mengubah isian menjadi draf
   `{ total, payers, split }` dan menampilkan pratinjau dengan `buildTransaction` dari `@tally/core` —
   fungsi yang sama dengan yang dipakai server.
2. **Outbox** (`apps/web/src/lib/outbox.ts`) menyimpan permintaan ke `localStorage` dengan
   `clientRequestId` acak, lalu memanggil `call("addTransaction")` = `POST /api/addTransaction`
   (`apps/web/src/lib/firebase/callable.ts`, token ID di header). Offline → tetap di antrean,
   dikirim otomatis saat online. Pil status di header menampilkan Menyimpan / Menunggu sinyal / Tersimpan.
3. **Adapter + handler** (`packages/server/src/http.ts` → `handlers/transactions.ts`): token ID
   diverifikasi `verifyIdToken` (salah → 401), identitas dari token (bukan body), lalu `parseInput` dengan
   skema Zod bersama (`packages/core/src/schemas.ts`, `strictObject` menolak
   field asing seperti `createdBy`).
4. **Service** (`packages/server/src/services/transactions.ts`) di dalam `runTransaction`:
   baca transaksi (idempotensi) + grup + semua anggota + summary → `assertMember` → `assertGroupOpen` →
   `buildTransaction` (ID anggota dari grup lain ditolak di sini) → `applyTransactionAdded` (saldo baru +
   nomor urut `seq`) → tulis dokumen transaksi **dan** summary dalam satu commit.
5. **Listener** di semua ponsel anggota (`apps/web/src/hooks/use-group.tsx`) menerima summary baru;
   angka saldo berganti dengan sorotan singkat + chip selisih (tanpa angka "berlari").

Bila gagal di tengah: transaksi Firestore bersifat all-or-nothing — tidak ada kondisi transaksi tersimpan
tetapi saldo belum berubah. Bila respons hilang di jaringan, kiriman ulang dengan `clientRequestId` yang
sama mengembalikan `duplicate: true` tanpa menulis apa pun.

## 2. Model data (Firestore) — sesuai implementasi

Semua nominal integer rupiah. Tipe lengkap: `packages/core/src/docs.ts`.

| Path | Field penting | Catatan |
| --- | --- | --- |
| `users/{uid}` | name, createdAt | Satu-satunya dokumen yang boleh ditulis klien (hanya `name`) |
| `users/{uid}/devices/{id}` | token, createdAt, updatedAt | Token FCM, lewat `/api/registerDevice` |
| `groups/{gid}` | name, status, memberUids, **adminUids**, pendingCount, currentRound, roundCount, memberCount, nextMemberOrder, reminderIntervalDays, proofsPurged | `adminUids` dipakai rules bukti bayar; `proofsPurged` hanya setelah ditutup |
| `groups/{gid}/members/{mid}` | uid (null = belum diklaim), displayName, role, order, paymentMethods | `order` = tie-break pembulatan |
| `groups/{gid}/invites/{sha256(token)}` | tokenHash, memberId, singleUse, expiresAt, revoked, uses | Tidak bisa dibaca klien |
| `groups/{gid}/transactions/{clientRequestId}` | title, total, payers[], splits[], split (spesifikasi asli), **seq**, category, occurredAt, version, deleted | Soft delete; `version` untuk deteksi ubah bersamaan |
| `groups/{gid}/transactions/{id}/history/{hid}` | action, byMember, at, before, reason | Catatan riwayat ubah/hapus |
| `groups/{gid}/summary/balances` | balances, **txSeq**, **settledThroughSeq**, version | Saldo putaran berjalan |
| `groups/{gid}/rounds/{clientRequestId}` | number, fromSeq, toSeq, transferCount, balances | Satu putaran settle up |
| `groups/{gid}/settlements/{sid}` | roundId, fromMember, toMember, **fromUid, toUid**, amount, **status (`pending`/`claimed`/`paid`)**, claimedBy, markedBy (konfirmasi), confirmedByAdmin, rejectNote, hasProof, reopenNote, nextReminderAt | `claimed` = menunggu konfirmasi penerima (ADR 0010) |
| `groups/{gid}/settlementProofs/{sid}` | data (bytes ≤ 700 KB), mimeType, size, uploadedBy, uploadedAt | Hanya pembayar/penerima/admin (`get`); dihapus saat grup ditutup |
| `groups/{gid}/reminders/{id}` | settlementId, channel, byUid, sentAt | Log pengingat |
| `rateLimits/{key}` | count, windowStart, expiresAt | Khusus server; satu dokumen per (aksi, uid/IP), tanpa TTL (butuh billing) |

**Penyimpangan dari CLAUDE.md §6:** transaksi tidak memakai field `roundId`. Putaran ditentukan oleh
nomor urut: transaksi dengan `seq ≤ summary.settledThroughSeq` sudah masuk putaran (terkunci). Alasan:
settle up cukup menulis O(jumlah anggota) dokumen, berapa pun banyaknya transaksi — lihat
[ADR 0002](adr/0002-putaran-berbasis-seq.md).

## 3. Ringkasan modul (apa · pemeriksaan keamanan · bila gagal di tengah)

**`packages/core/src/money.ts`** — Tipe Rupiah, `allocateProportional` (largest remainder dengan BigInt agar
`total × bobot` tidak kehilangan presisi), `splitEvenly`. Tidak ada I/O; aman. Input bukan integer ≥ 0
langsung `TallyError` (`invalid_amount`). Deterministik: urutan input = tie-break.

**`packages/core/src/split.ts`** — Lima mode (rata, bayar sendiri, ke orang tertentu, nominal per orang,
rincian struk) → daftar `{memberId, amount}`. `buildTransaction` memvalidasi payer (jumlah = total, tidak
ganda, anggota grup) dan memastikan invarian 1–2 sebelum mengembalikan hasil. Anggota tak dikenal →
`unknown_member` (inilah yang menolak ID anggota grup lain).

**`packages/core/src/settle.ts` + `balances.ts`** — Saldo bersih = dibayar − ditanggung. Greedy: yang paling
berutang ↔ yang paling berpiutang, tie-break urutan bergabung, ≤ n−1 transfer. Menolak saldo yang
jumlahnya ≠ 0. `netPositions` menggabungkan saldo putaran + transfer pending untuk tampilan.

**`packages/core/src/ledger.ts`** — Model murni summary (`applyTransactionAdded/Updated/Deleted`,
`applySettleUp`) dan penghitung `pendingCount` (`applySettlementMarkedPaid/Reopened`, `canCloseGroup`).
Server memanggil fungsi ini di dalam transaksi Firestore, sehingga property test di core membuktikan
invarian 7–9 pada logika yang benar-benar dipakai produksi.

**`packages/core/src/schemas.ts`** — Skema Zod bersama untuk semua endpoint. `strictObject` di mana-mana;
nominal `z.int()` (safe integer) ≥ 0; teks dirapikan & dibatasi; gambar base64 dibatasi tipe & panjangnya
(struk ≤ 3 MB, bukti ≤ 700 KB).

**`packages/server/src/http.ts`** — Adapter `Request` → handler → `Response`, pengganti platform Cloud
Functions: tabel endpoint (`Object.hasOwn`, nama tak dikenal 404), App Check (`verifyToken`, wajib bila
`ENFORCE_APP_CHECK`), **(a) identitas** `verifyIdToken` (token salah → 401 dan handler tidak dipanggil),
JSON ≤ 4,5 MB, pemetaan `ApiError` → status HTTP; error tak terduga → 500 umum + log. Cron: `CRON_SECRET`
dibandingkan waktu-konstan, secret kosong selalu ditolak. Diuji `http.test.ts` (termasuk uji mutasi).

**`packages/server/src/lib/images.ts`** — Base64 → Buffer; ukuran byte dan **magic bytes** harus cocok dengan
tipe yang diklaim (label dari klien tidak dipercaya). Pengganti pemeriksaan `contentType` di storage.rules.

**`packages/server/src/policies/index.ts`** — Satu tempat aturan akses: `assertAuth`, `assertNotAnonymous`,
`assertMember`, `assertAdmin`, `assertGroupOpen`, `assertCanEditTransaction`, `assertSettlementParty`,
`assertSettlementRecipient`. Grup yang tidak ada dan grup orang lain menghasilkan pesan & kode yang sama
(`permission-denied`) agar ID grup tidak bisa ditebak.

**`packages/server/src/services/transactions.ts`** — Tambah/ubah/hapus transaksi + summary dalam satu
transaksi. Ubah memakai `expectedVersion` (tolak bila sudah diubah orang lain) dan menolak transaksi
terkunci. Hapus = soft delete + riwayat. Gagal di tengah → tidak ada yang tertulis.

**`packages/server/src/services/settlements.ts`** — `settleUp` (idempoten lewat ID putaran = clientRequestId,
ditolak bila summary berubah sejak pratinjau). **Lunas butuh konfirmasi penerima (ADR 0010):**
`markSettlementPaid` dari yang berutang = klaim (`claimed`), dari penerima = langsung lunas;
`confirmSettlement` / `rejectSettlement` (alasan wajib) hanya penerima, atau admin bila penerima belum
punya akun (`recipientActor`). Urutan status dijaga `settlementTransition` (core). Bukti opsional ditulis
ke `settlementProofs` **di transaksi yang sama**. `pendingCount` menghitung yang belum `paid` dan diubah
di dokumen grup yang sama → `closeGroup` terserialisasi. Notifikasi dikirim setelah commit (`notify.ts`).

**`packages/server/src/services/proofs.ts`** — Tutup grup menghapus semua foto bukti (agar kuota 1 GiB tidak
penuh); riwayat transaksi & transfer tetap. `closeGroup` menulis `proofsPurged: false` bersama
`status: closed`, lalu menghapus per batch (≤ 200) sambil mereset `hasProof`. Terputus → cron melanjutkan
(`purgeClosedGroupProofs`). Aman diulang.

**`packages/server/src/services/invites.ts`** — Token 32 byte acak, hanya SHA-256 yang disimpan. `joinGroup`
mencari undangan lewat collection group query, lalu di dalam transaksi memeriksa: belum dicabut, belum
kedaluwarsa, belum dipakai (klaim). Tautan klaim mengikat nama buatan admin ke akun baru dan memindahkan
`fromUid/toUid` di settlement milik nama itu (mitigasi tamu yang kehilangan akun anonim).

**`packages/server/src/services/receipts.ts` + `ai/`** — Foto dari body (bukan Storage; tidak disimpan),
dicek magic bytes sebelum kuota dipakai → model vision lewat REST
(`ai/factory.ts` memilih penyedia dari `RECEIPT_AI_PROVIDER`: default Gemini lewat `gemini.ts`, atau
API bergaya OpenAI seperti Mistral lewat `openai-compatible.ts`; ADR 0007, 0008) dengan skema JSON dari
Zod → bulatkan ke integer →
validasi Zod → `checkReceipt`
(item = subtotal, subtotal + pajak + service − diskon = total). Tidak cocok → `needsReview`. Kuota per
pengguna per hari; kunci API dari env server (Sensitive di Vercel). Hasil tidak pernah disimpan otomatis.

**`packages/server/src/services/reminders.ts`** — Vercel Cron 09.00 WIB (Hobby: ±59 menit): collection group
query transfer pending yang jatuh tempo → FCM ke semua perangkat pembayar (token mati dibersihkan) → log +
jadwal berikutnya dalam transaksi. Email cadangan dihapus (ekstensi butuh Blaze). Pengingat manual dibatasi
1 per transfer per 12 jam.

**`apps/web/src/lib/outbox.ts`** — Antrean offline untuk transaksi baru. Gagal jaringan → coba lagi; gagal
validasi/izin → ditandai gagal dan ditampilkan. Aman diulang karena idempotensi server.

**`firestore.rules`** — Lapisan kedua. Klien tidak bisa menulis data grup apa pun; baca hanya untuk
`memberUids`; `invites`, `devices`, `rateLimits`, `mail` tertutup total. `settlementProofs`: hanya `get`
oleh pembayar/penerima/admin (`exists()` dicek dulu — di rules `error || true` bernilai true), `list` dan
tulis ditolak.

## 4. Titik kritis tiap endpoint (CLAUDE.md §2.4)

(a) identitas dari token terverifikasi (`http.ts` memanggil `verifyIdToken`, lalu `assertAuth`) ·
(b) keanggotaan diperiksa · (c) validasi Zod · (d) penulisan di dalam transaksi Firestore. Semua path
relatif ke `packages/server/src/`; baris dihasilkan dari kode per 2026-10-29.

| Endpoint | (a) identitas | (b) keanggotaan / peran | (c) Zod | (d) transaksi |
| --- | --- | --- | --- | --- |
| registerDevice | handlers/devices.ts:8 | uid dari token = pemilik dokumen | handlers/devices.ts:9 | services/devices.ts:16 |
| unregisterDevice | handlers/devices.ts:16 | uid dari token = pemilik dokumen | handlers/devices.ts:17 | services/devices.ts:35 |
| createGroup | handlers/groups.ts:14 (+ bukan tamu :15) | — (grup baru; pemanggil jadi admin) | handlers/groups.ts:16 | services/groups.ts:38 |
| updateGroup | handlers/groups.ts:22 | services/groups.ts:100 (peran :101) | handlers/groups.ts:23 | services/groups.ts:98 |
| closeGroup | handlers/groups.ts:28 | services/groups.ts:131 (peran :132) | handlers/groups.ts:29 | services/groups.ts:126 |
| createInvite | handlers/invites.ts:20 | services/invites.ts:63 (peran :64) | handlers/invites.ts:21 | services/invites.ts:61 |
| revokeInvite | handlers/invites.ts:27 | services/invites.ts:96 (peran :97) | handlers/invites.ts:28 | services/invites.ts:92 |
| listInvites | handlers/invites.ts:33 | services/invites.ts:109 (peran :110) | handlers/invites.ts:34 | services/invites.ts:106 |
| previewInvite | tanpa login (rate limit IP, handlers/invites.ts:41) | token undangan valid (services/invites.ts) | handlers/invites.ts:40 | — (hanya baca) |
| joinGroup | handlers/invites.ts:47 | token valid services/invites.ts:178 | handlers/invites.ts:48 | services/invites.ts:167 |
| addMember | handlers/members.ts:8 | services/members.ts:24 (peran :25) | handlers/members.ts:9 | services/members.ts:22 |
| updateMember | handlers/members.ts:14 | services/members.ts:58 (peran :85) | handlers/members.ts:15 | services/members.ts:56 |
| scanReceipt | handlers/receipts.ts:10 | services/receipts.ts:70 | handlers/receipts.ts:11 | — (hanya kuota, services/rateLimit.ts:22) |
| settleUp | handlers/settlements.ts:24 | services/settlements.ts:63 (peran :64) | handlers/settlements.ts:25 | services/settlements.ts:60 |
| markSettlementPaid | handlers/settlements.ts:32 | services/settlements.ts:184 (peran :188) | handlers/settlements.ts:33 | services/settlements.ts:182 |
| confirmSettlement | handlers/settlements.ts:41 | services/settlements.ts:228 (peran :229) | handlers/settlements.ts:42 | services/settlements.ts:226 |
| rejectSettlement | handlers/settlements.ts:50 | services/settlements.ts:257 (peran :258) | handlers/settlements.ts:51 | services/settlements.ts:255 |
| reopenSettlement | handlers/settlements.ts:59 | services/settlements.ts:291 (peran :293) | handlers/settlements.ts:60 | services/settlements.ts:289 |
| attachSettlementProof | handlers/settlements.ts:68 | services/settlements.ts:323 (peran :324) | handlers/settlements.ts:69 | services/settlements.ts:321 |
| sendSettlementReminder | handlers/settlements.ts:77 | services/reminders.ts:96 (peran :99) | handlers/settlements.ts:78 | services/reminders.ts (recordReminder) |
| addTransaction | handlers/transactions.ts:13 | services/transactions.ts:56 | handlers/transactions.ts:14 | services/transactions.ts:53 |
| updateTransaction | handlers/transactions.ts:21 | services/transactions.ts:103 (peran :108) | handlers/transactions.ts:22 | services/transactions.ts:100 |
| deleteTransaction | handlers/transactions.ts:30 | services/transactions.ts:157 (peran :163) | handlers/transactions.ts:31 | services/transactions.ts:154 |
| Cron harian (pengingat + hapus bukti) | `CRON_SECRET` (http.ts `isCronAuthorized`) | — (sistem) | — | services/reminders.ts (recordReminder); services/proofs.ts (batch) |

## 5. Perkiraan pembacaan & penulisan (CLAUDE.md §2.9)

N = jumlah anggota (maks 50), P = transfer pending. Setiap `get()` di rules = +1 baca.

| Aksi | Baca | Tulis |
| --- | --- | --- |
| Buka grup (listener grup, anggota, summary, pending, 5 transaksi terbaru) | 1 + N + 1 + P + 5 (+≈4 get rules) | — |
| Halaman Transaksi | 30 per halaman ("Muat lagi" +30) | — |
| Grup saya | ≤ 50 dokumen grup | — |
| addTransaction | N + 3 | 2 (+ tiap klien yang membuka grup menerima 2 dokumen berubah) |
| update/deleteTransaction | N + 3 | 3 (termasuk riwayat) |
| settleUp | N + 3 | ≤ N + 2 (tidak tergantung jumlah transaksi) |
| markSettlementPaid / confirm / reject / reopen | N + 2 | 1–2 (+1 bukti) |
| joinGroup | 1 query + N + 3 (+ 2 rate limit) | 3–4 (+ 2 rate limit) |
| Buka bukti bayar (rules `get`) | 1 + 2 (settlement + grup di rules) | — |
| Tandai lunas + bukti | N + 2 | 3 (settlement, grup, bukti) |
| Tutup grup (+ hapus B bukti) | N + 2 + ≈2B | 1 + 2B |
| Pengingat cron per transfer jatuh tempo | grup + N (sekali per grup) + perangkat | 2 |
| Cron: cek grup tertutup yang belum bersih | 1 query (biasanya 0 hasil) | — |

Contoh grup 6 orang yang mencatat 200 transaksi sebulan dengan 6 ponsel aktif: ±200 × (9 + 6×2) ≈ 4.200
baca + 400 tulis untuk penulisan, ditambah pembukaan aplikasi — jauh di bawah kuota gratis harian
Firestore (cek halaman harga resmi sebelum rilis; kuota bisa berubah).

## 6. Invarian dan test yang membuktikannya

| # | Invarian | Test |
| --- | --- | --- |
| 1, 2 | Σ split = total, Σ payer = total | `packages/core/src/split.property.test.ts` |
| 3 | Σ saldo grup = 0 | `settle.property.test.ts`, `ledger.property.test.ts` |
| 4 | Menjalankan semua transfer → semua saldo 0, ≤ n−1 transfer | `settle.property.test.ts` |
| 5 | Deterministik | `money.property.test.ts`, `split.property.test.ts`, `settle.property.test.ts` |
| 6 | Tidak ada nominal desimal/negatif | `split.property.test.ts`, `schemas.test.ts`, test server |
| 7 | Grup closed tanpa transfer yang belum lunas (pending/claimed) | `ledger.property.test.ts`, `packages/server/test/settlements.test.ts`, `concurrency.test.ts` |
| 8 | Summary = hitung ulang transaksi (urutan acak tambah/ubah/hapus/settle) | `ledger.property.test.ts` + `expectSummaryMatchesTransactions` di emulator |
| 9 | pendingCount = jumlah settlement yang belum `paid` | `ledger.property.test.ts` + `expectPendingCountConsistent` di emulator |

Checklist otorisasi CLAUDE.md §7: `packages/server/test/authorization.test.ts`, `invites.test.ts`,
`concurrency.test.ts`, `images.test.ts` (bukti bayar hanya pihak transfer/admin), `proof-purge.test.ts`,
`settlement-confirm.test.ts` (klaim → konfirmasi/tolak, admin wakil hanya untuk penerima tanpa akun),
`packages/server/src/http.test.ts` (token & App Check), dan `tests/rules/firestore.rules.test.ts` (termasuk
bukti bayar: anggota lain & orang luar ditolak) — semua tercakup dan hijau.

## 7. Klien: tampilan & gerak

- Design system: `design-system/tally/MASTER.md` (ui-ux-pro-max) + penyesuaian; gaya layar dari taste-skill
  (pastel-consumer). Token di `apps/web/src/app/globals.css`.
- Data dibaca di klien (listener) sesuai CLAUDE.md §3; server Next mengirim kerangka statis lalu Suspense.
  Validasi "instant navigation" Next 16 dibatasi ke segmen yang memintanya (`next.config.ts`) karena area
  aplikasi memang dirender di peramban.
- Transisi halaman: React `<ViewTransition>` (`components/layout/page-transition.tsx`, CSS di
  `globals.css`). Umpan balik mikro dengan Motion (`lib/motion.ts`). `MotionConfig reducedMotion="user"` +
  CSS reduced-motion bertingkat.
