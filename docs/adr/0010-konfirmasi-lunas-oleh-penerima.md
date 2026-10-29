# ADR 0010 — Tanda lunas harus dikonfirmasi penerima

**Status:** diterima (2026-10-29), diputuskan Juan · **Mengubah:** aturan produk 2 di CLAUDE.md §1 dan
menjawab pertanyaan terbuka CLAUDE.md §11 ("Apakah tanda lunas dari pembayar saja cukup tanpa
konfirmasi penerima?" → **tidak**).

## Keputusan

```
pending ──claim (yang berutang, "Lunasi")──▶ claimed ──confirm (penerima)──▶ paid
   ▲                                            │
   └─────────reject (penerima, alasan wajib)────┘
pending/claimed ──receive (penerima, "Tandai diterima", mis. tunai)──▶ paid
paid ──reopen (penerima, alasan wajib)──▶ pending
```

1. **(1a)** Penerima yang belum punya akun (nama yang belum diklaim): **admin** mengonfirmasi atas
   namanya; tercatat `confirmedByAdmin: true`. Admin TIDAK bisa mewakili penerima yang punya akun.
2. Penerima boleh langsung menandai **diterima** tanpa klaim.
3. Penolakan **wajib** beralasan; transfer kembali `pending`, pengingat ke yang berutang berjalan lagi.
4. **Tidak ada** konfirmasi otomatis. Penerima diberi notifikasi saat ada klaim; yang berutang diberi
   notifikasi saat dikonfirmasi atau ditolak (`services/notify.ts`).

Yang berutang selalu mengklaim dulu, walau ia admin yang mewakili penerima tanpa akun: verifikasi tetap
dua langkah dan tercatat.

## Implementasi

- Urutan status: `settlementTransition` + `applySettlementStatusChange` di `packages/core/src/ledger.ts`
  (fungsi murni, property test fast-check 500 urutan acak).
- `pendingCount` = transfer yang **belum `paid`** (pending + claimed) → grup tidak bisa ditutup selama
  masih ada klaim yang belum dikonfirmasi (invarian 7 & 9).
- Endpoint: `markSettlementPaid` (yang berutang → klaim; penerima/admin wakil → lunas),
  `confirmSettlement`, `rejectSettlement`, `reopenSettlement`. Siapa "penerima": `recipientActor` di
  `packages/server/src/policies/index.ts`. Semua di dalam `runTransaction`; konfirmasi & tolak bersamaan
  → tepat satu yang menang (diuji).
- Transfer `claimed` tidak diingatkan (`nextReminderAt: null`); pengingat manual ditolak dengan pesan
  "menunggu konfirmasi penerima".

## Akibat

- Satu tulis tambahan per transfer (klaim + konfirmasi), tanpa baca tambahan.
- Penerima yang tidak pernah membuka aplikasi membuat grup tidak bisa ditutup → mitigasi: notifikasi
  ke penerima (FCM sekarang, bot Telegram berikutnya), dan admin bisa mewakili penerima tanpa akun.
