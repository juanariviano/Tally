# ADR 0002 — Putaran settle up berbasis nomor urut transaksi (`seq`), bukan `roundId` per transaksi

**Status:** diterima · **Menyimpang dari:** CLAUDE.md §6 (field `transactions.roundId`).

## Masalah
Dengan `roundId` di tiap transaksi, settle up harus memperbarui SEMUA transaksi terbuka dalam satu
transaksi Firestore. Liburan sebulan bisa menghasilkan ratusan transaksi → melewati batas operasi per
transaksi, atau harus dipecah sehingga ada keadaan setengah jadi.

## Keputusan
- Setiap transaksi mendapat `seq = summary.txSeq + 1` saat dibuat (di transaksi yang sama).
- `settleUp` menyimpan `summary.settledThroughSeq = txSeq` saat itu, mereset saldo putaran ke nol, dan
  menyimpan rentang `fromSeq..toSeq` di dokumen putaran.
- Transaksi terkunci bila `seq ≤ settledThroughSeq` (`isTransactionLocked` di `packages/core/src/ledger.ts`).
- Transaksi yang dibuat setelah settle up otomatis masuk putaran berikutnya (aturan produk 5).

## Akibat
- Settle up menulis O(anggota) dokumen (≤ 52 untuk 50 anggota), berapa pun jumlah transaksinya.
- Satu sumber kebenaran untuk "terkunci" yang dibaca di transaksi yang sama dengan ubah/hapus.
- Penghitung `txSeq` di dokumen summary — dokumen yang memang sudah diperbarui setiap penulisan transaksi,
  jadi tidak menambah titik kontensi baru (batas praktis ±1 tulis/detik per grup, cukup untuk grup teman).
- Invarian 8 diuji terhadap "transaksi tidak dihapus dengan `seq > settledThroughSeq`".
