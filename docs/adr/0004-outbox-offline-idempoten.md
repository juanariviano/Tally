# ADR 0004 — Outbox offline untuk transaksi baru, aman diulang lewat `clientRequestId`

**Status:** diterima · **Konteks:** CLAUDE.md §8 (sinyal tidak stabil, status "menyimpan" yang jelas).

- Form transaksi baru menyimpan permintaan ke `localStorage` (per akun) lalu mengirimnya ke
  `addTransaction`. Gagal jaringan → tetap di antrean dan dicoba lagi saat online/tab terlihat/20 detik.
- ID dokumen transaksi = `clientRequestId`. Kiriman ulang mengembalikan `duplicate: true` tanpa menulis.
- Error validasi/izin tidak diulang: ditampilkan di form, atau ditandai "Gagal disimpan" di pil status.
- Ubah/hapus transaksi, settle up, tandai lunas tetap butuh koneksi (lebih jarang, butuh data terbaru).
