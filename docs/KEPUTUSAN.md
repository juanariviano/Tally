# Keputusan yang perlu ditinjau Juan

CLAUDE.md §11 meminta keputusan ini ditanyakan, bukan ditebak. Karena aplikasi diminta langsung jadi,
setiap butir diisi dengan default yang **paling aman / paling mudah dibalik**, dan dicatat di sini.
Ubah sesuai keputusanmu.

## Dari CLAUDE.md §11

| Topik | Default yang dipakai | Di mana mengubahnya |
| --- | --- | --- |
| Anggota keluar / menolak bayar | **Belum ada fitur hapus tagihan.** Grup tetap terbuka sampai transfer lunas (aturan produk 1 tidak pernah dilanggar). Anggota juga belum bisa dikeluarkan. | Fitur baru: callable `waiveSettlement` (admin, wajib catatan) yang mengurangi `pendingCount` dalam transaksi |
| Tanda lunas cukup dari pembayar? | **Tidak** (diputuskan Juan 2026-10-29, ADR 0010). Yang berutang menekan **Lunasi** → menunggu konfirmasi; penerima **Konfirmasi** atau **Tolak** (alasan wajib). Penerima tanpa akun diwakili admin. Penerima boleh langsung menandai diterima. Tanpa konfirmasi otomatis. | `packages/core/src/ledger.ts` (`settlementTransition`), `packages/server/src/policies` (`recipientActor`) |
| Hosting web | **Vercel Hobby** — sekarang juga menjalankan server API (ADR 0009). Adapter `http.ts` menerima `Request` standar, jadi bisa dipindah. | `apps/web/vercel.json` |
| Penyedia AI struk | **Gemini 3.5 Flash + cadangan 3.5 Flash-Lite, tier gratis AI Studio** (ADR 0008, diuji dengan struk nyata; 3.8 Flash sering timeout), diputuskan Juan 2026-10-29 setelah paket gratis Mistral ternyata tidak mengaktifkan API key. Penyedia bergaya OpenAI (Mistral berbayar, Groq, ...) bisa dipilih lewat `.env` (ADR 0007). Kuota gratis kecil: tinjau ulang setelah pemakaian nyata. | `apps/web/.env.local` / env Vercel (`RECEIPT_AI_*`), `packages/server/src/ai/` |
| Kanal pengingat selain FCM | Tombol WhatsApp manual (tautan `wa.me`, gratis). Email cadangan **dihapus** (ekstensi butuh Blaze, ADR 0009). Juan minta notifikasi otomatis lewat bot WA/Telegram (2026-10-29): WhatsApp otomatis resmi berbayar → usulan **bot Telegram** (gratis), menunggu persetujuan rancangan. | `packages/server/src/services/notify.ts` |
| Segmen awal | Produk & landing page melayani **keduanya** (kos & trip). | Copy di `apps/web/src/app/page.tsx` |
| Cara membundel core | Tidak perlu lagi: `packages/core` & `packages/server` di-transpilasi Next.js (`transpilePackages`). ADR 0001 digantikan ADR 0009. | `apps/web/next.config.ts` |

## Keputusan tambahan yang saya ambil

| Keputusan | Alasan |
| --- | --- |
| Akun tamu tidak bisa **membuat** grup (boleh bergabung) | Akun anonim hilang bila data peramban dihapus — grup bisa kehilangan admin satu-satunya. |
| Grup hanya bisa ditutup bila transfer lunas **dan** saldo putaran berjalan nol | Mencegah utang dari transaksi yang belum di-settle hilang saat grup ditutup. |
| Putaran berbasis `seq`, bukan `roundId` (ADR 0002) | Settle up O(anggota) tulis, tanpa batas jumlah transaksi. |
| Maks 50 anggota per grup, 100 item per struk, 3 rekening per anggota | Membatasi biaya baca per transaksi & ukuran dokumen. (`packages/core/src/constants.ts`) |
| Tautan klaim berlaku 3 hari dan sekali pakai, undangan umum 7 hari | Tautan klaim terikat ke kondisi keanggotaan saat dibuat. Klaim ulang hanya untuk anggota dengan akun tamu aktif. |
| Kuota scan struk 20/pengguna/hari | Mengendalikan biaya AI (`SCAN_DAILY_LIMIT`). |
| Pengingat otomatis setiap 2 hari pukul 09.00 WIB (bisa diubah admin, 0 = mati) | Sopan tetapi tetap jalan. |
| Rate limit: buat grup 20/hari, undangan 50/hari, join 10/jam per akun & 30/jam per IP | Mencegah penyalahgunaan; App Check tetap lapisan utama. |
| ID grup = `clientRequestId` dari klien | Idempoten: sinyal putus saat membuat grup tidak menghasilkan grup ganda. |
| Firestore `asia-southeast2` (Jakarta), server API Vercel `sin1` (Singapura) | Dekat pengguna; region Firestore tidak bisa diubah. Hobby hanya boleh satu region fungsi. |
| `cacheComponents` Next 16 tetap aktif, validasi instant hanya per segmen | Area aplikasi dirender di klien (CLAUDE.md §3). |
| **Tetap paket Spark, tanpa kartu** (diputuskan Juan 2026-10-29) | Cloud Functions, Storage, Secret Manager, ekstensi tidak dipakai; server di Vercel (ADR 0009). |
| Foto struk tidak disimpan | Hanya dibaca AI lalu dibuang; tidak ada Storage. `receiptPath` dihapus dari transaksi. |
| Foto bukti bayar di Firestore, maks 700 KB, dikecilkan di perangkat | Batas dokumen Firestore 1 MiB; tangkapan layar transfer biasanya < 300 KB. |
| **Tutup grup menghapus semua foto bukti** (permintaan Juan 2026-10-29) | Agar kuota 1 GiB tidak penuh. Riwayat transaksi & transfer tetap. UI memperingatkan di dialog tutup grup dan di form bukti. Terputus → cron melanjutkan. |
| Server memeriksa magic bytes gambar | `mimeType` dari klien tidak dipercaya (pengganti pemeriksaan di storage.rules). |

## Belum dikerjakan (sengaja)

- Mengeluarkan anggota / menghapus tagihan (menunggu keputusan di atas).
- Sentry: belum dipasang (butuh akun & DSN). Cara memasang ada di SETUP-MANUAL §12.
- Menggabungkan akun tamu ke akun Google yang **sudah ada** (bila Google itu sudah terdaftar): saat ini
  ditolak dengan pesan; jalan keluarnya admin membuat tautan klaim ulang.
- Set foto struk nyata untuk mengukur akurasi AI (CLAUDE.md tahap 2) — perlu foto dari pemakaian nyata.
