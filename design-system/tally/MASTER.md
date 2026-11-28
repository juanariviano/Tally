# Design System Master File

> **LOGIC:** When building a specific page, first check `design-system/pages/[page-name].md`.
> If that file exists, its rules **override** this Master file.
> If not, strictly follow the rules below.

---

**Project:** Tally
**Generated:** 2026-10-28 22:25:50
**Category:** Expense Splitter / Bill Split
**Design Dials:** Motion 4/10 (Standard) | Density 6/10 (Standard)

---

## Global Rules

### Color Palette

| Role | Hex | CSS Variable |
|------|-----|--------------|
| Primary | `#059669` | `--color-primary` |
| On Primary | `#000000` | `--color-on-primary` |
| Secondary | `#10B981` | `--color-secondary` |
| On Secondary | `#000000` | `--color-on-secondary` |
| Accent/CTA | `#DC2626` | `--color-accent` |
| On Accent/CTA | `#FFFFFF` | `--color-on-accent` |
| Background | `#F8FAFC` | `--color-background` |
| Foreground | `#0F172A` | `--color-foreground` |
| Card | `#FFFFFF` | `--color-card` |
| Card Foreground | `#0F172A` | `--color-card-foreground` |
| Muted | `#F0F8F6` | `--color-muted` |
| Muted Foreground | `#475569` | `--color-muted-foreground` |
| Border | `#E1F2ED` | `--color-border` |
| Destructive | `#DC2626` | `--color-destructive` |
| On Destructive | `#FFFFFF` | `--color-on-destructive` |
| Ring | `#059669` | `--color-ring` |

**Color Notes:** Balance green + owe red

### Typography

- **Heading Font:** Calistoga
- **Body Font:** Inter
- **Mood:** saas, boutique, electric, warm, editorial, bold, premium, fintech, business, dual font, human warmth
- **Google Fonts:** [Calistoga + Inter](https://fonts.googleapis.com/css2?family=Calistoga:ital@0;1&family=Inter:wght@300;400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap)

**CSS Import:**
```css
@import url('https://fonts.googleapis.com/css2?family=Calistoga:ital@0;1&family=Inter:wght@300;400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap');
```

### Spacing Variables

*Density: 6/10 — Standard*

| Token | Value | Usage |
|-------|-------|-------|
| `--space-xs` | `4px` / `0.25rem` | Tight gaps |
| `--space-sm` | `8px` / `0.5rem` | Icon gaps, inline spacing |
| `--space-md` | `16px` / `1rem` | Standard padding |
| `--space-lg` | `24px` / `1.5rem` | Section padding |
| `--space-xl` | `32px` / `2rem` | Large gaps |
| `--space-2xl` | `48px` / `3rem` | Section margins |
| `--space-3xl` | `64px` / `4rem` | Hero padding |

### Shadow Depths

| Level | Value | Usage |
|-------|-------|-------|
| `--shadow-sm` | `0 1px 2px rgba(0,0,0,0.05)` | Subtle lift |
| `--shadow-md` | `0 4px 6px rgba(0,0,0,0.1)` | Cards, buttons |
| `--shadow-lg` | `0 10px 15px rgba(0,0,0,0.1)` | Modals, dropdowns |
| `--shadow-xl` | `0 20px 25px rgba(0,0,0,0.15)` | Hero images, featured cards |

---

## Component Specs

### Buttons

```css
/* Primary Button */
.btn-primary {
  background: #DC2626;
  color: #FFFFFF;
  padding: 12px 24px;
  border-radius: 8px;
  font-weight: 600;
  transition: all 200ms ease;
  cursor: pointer;
}

.btn-primary:hover {
  opacity: 0.9;
  transform: translateY(-1px);
}

/* Secondary Button */
.btn-secondary {
  background: transparent;
  color: #0F172A;
  border: 2px solid #059669;
  padding: 12px 24px;
  border-radius: 8px;
  font-weight: 600;
  transition: all 200ms ease;
  cursor: pointer;
}
```

### Cards

```css
.card {
  background: #F8FAFC;
  border-radius: 12px;
  padding: 24px;
  box-shadow: var(--shadow-md);
  transition: all 200ms ease;
  cursor: pointer;
}

.card:hover {
  box-shadow: var(--shadow-lg);
  transform: translateY(-2px);
}
```

### Inputs

```css
.input {
  padding: 12px 16px;
  border: 1px solid #E2E8F0;
  border-radius: 8px;
  font-size: 16px;
  transition: border-color 200ms ease;
}

.input:focus {
  border-color: #059669;
  outline: none;
  box-shadow: 0 0 0 3px #05966920;
}
```

### Modals

```css
.modal-overlay {
  background: rgba(0, 0, 0, 0.5);
  backdrop-filter: blur(4px);
}

.modal {
  background: white;
  border-radius: 16px;
  padding: 32px;
  box-shadow: var(--shadow-xl);
  max-width: 500px;
  width: 90%;
}
```

---

## Style Guidelines

**Style:** Flat Design

**Keywords:** 2D, minimalist, bold colors, no shadows, clean lines, simple shapes, typography-focused, modern, icon-heavy

**Best For:** Web apps, mobile apps, cross-platform, startup MVPs, user-friendly, SaaS, dashboards, corporate

**Key Effects:** No gradients/shadows, simple hover (color/opacity shift), fast loading, clean transitions (150-200ms ease), minimal icons

### Page Pattern

**Pattern Name:** Product Demo + Features

- **Conversion Strategy:** Use an interactive demo only when it explains value better than static media. Provide captions, transcript, visible play/pause controls, and a non-video fallback; do not autoplay under reduced motion. Pause media when offscreen or hidden and keep the final product state available as static content.
- **CTA Placement:** Video center + CTA right/bottom
- **Section Order:** Hero > Product video/mockup (center) > Feature breakdown per section > Comparison (optional) > CTA

---

## Motion

**Stagger List** (Standard) — Trigger: load or scroll | Duration: 300-450ms | Easing: `back.out(1.4)`

```js
gsap.from('.grid-item', { opacity: 0, scale: 0.92, y: 16, duration: 0.4, stagger: { each: 0.06, from: 'start', grid: 'auto' }, ease: 'back.out(1.4)' });
```

**Framework notes:** grid: 'auto' lets GSAP infer rows/columns from a CSS grid layout for a natural wave stagger; Use matchMedia('(prefers-reduced-motion: reduce)') to skip non-essential motion and render the final state immediately

- ✅ Combine with from: 'center' for a bento-grid layout to draw the eye inward first
- ❌ Don't use back.out on dense data tables; the overshoot reads as sloppy on informational UI
- ⚡ Group DOM writes; avoid interleaving layout reads (getBoundingClientRect) between staggered tweens

---

## Anti-Patterns (Do NOT Use)

- ❌ Complex shadows
- ❌ 3D effects
- ❌ Muted colors
- ❌ Low energy

### Additional Forbidden Patterns

- ❌ **Emojis as icons** — Use SVG icons (Heroicons, Lucide, Simple Icons)
- ❌ **Missing cursor:pointer** — All clickable elements must have cursor:pointer
- ❌ **Layout-shifting hovers** — Avoid scale transforms that shift layout
- ❌ **Low contrast text** — Maintain 4.5:1 minimum contrast ratio
- ❌ **Instant state changes** — Always use transitions (150-300ms)
- ❌ **Invisible focus states** — Focus states must be visible for a11y

---

## Pre-Delivery Checklist

Before delivering any UI code, verify:

- [ ] No emojis used as icons (use SVG instead)
- [ ] All icons from consistent icon set (Heroicons/Lucide)
- [ ] `cursor-pointer` on all clickable elements
- [ ] Hover states with smooth transitions (150-300ms)
- [ ] Light mode: text contrast 4.5:1 minimum
- [ ] Focus states visible for keyboard navigation
- [ ] `prefers-reduced-motion` respected
- [ ] Responsive: 375px, 768px, 1024px, 1440px
- [ ] No content hidden behind fixed navbars
- [ ] No horizontal scroll on mobile

---

## Penyesuaian Tally (keputusan proyek — berlaku di atas bagian yang dihasilkan otomatis)

Bagian di atas dihasilkan `ui-ux-pro-max` (kategori terverifikasi: *Expense Splitter / Bill Split*).
Penyesuaian berikut diambil saat membangun layar dengan `taste-skill` (gaya app **pastel-consumer**,
seed 416438439) dan aturan CLAUDE.md §8. Token final ada di `apps/web/src/app/globals.css`.

| Hal | Hasil generator | Dipakai di Tally | Alasan |
| --- | --- | --- | --- |
| Warna tombol utama | Accent/CTA `#DC2626` (merah) | Primary `#047857` + teks putih | Merah sudah berarti "perlu membayar"; tombol utama merah membingungkan. `#059669` + teks hitam diganti `#047857` + putih (kontras 5,5:1). |
| Merah | Destructive `#DC2626` | Hanya untuk utang & aksi berbahaya | Taste: "warna berkata baik/buruk, bukan naik/turun". |
| Font | Calistoga + Inter (+JetBrains Mono) | **Plus Jakarta Sans** (satu keluarga) | Dari database yang sama ("Friendly SaaS"). Dirancang untuk identitas Jakarta — wajah huruf dari dunia penggunanya; angka tabular untuk rupiah. Monospace dilarang taste-skill di luar kode. |
| Overlay modal | `backdrop-filter: blur(4px)` | Scrim polos `bg-black/40` | Taste melarang glass; blur mahal di ponsel kelas menengah. |
| Bayangan kartu | `--shadow-md` pada kartu | Kartu datar + garis 1px | Gaya Flat Design di MASTER sendiri ("no shadows") dan taste app rules. Bayangan hanya untuk yang melayang (dialog, menu). |
| Gerak daftar | GSAP stagger `back.out(1.4)` 300–450 ms | Motion, 150–250 ms, ease-out, tanpa overshoot | CLAUDE.md §8 (umpan balik 150–250 ms) dan MASTER sendiri: "jangan back.out pada data informatif". Tanpa GSAP (bukan dependensi stack). |
| Radius | 8–12px | Kartu 20px, kontrol pil penuh, input 12px | Gaya pastel-consumer: satu radius besar, turun bertahap di dalamnya. |
| Garis input | `#E2E8F0` | `#8B95A5` | Batas kontrol harus ≥ 3:1 (WCAG 1.4.11). |
| Mode gelap | — | Gelap netral (`#0B0B0C`), bukan navy/slate | Taste app rules. |

**Identitas anggota:** 8 pasangan warna pucat + tinta gelap (≥ 60° antar anggota berurutan), dipakai
hanya untuk avatar — bukan untuk data uang.

**Elemen khas:** batang saldo divergen dari garis nol (hijau ke kanan = akan menerima, merah ke kiri =
perlu membayar), di `components/money/balance-bars.tsx`.

**Gerak (setelah tata letak stabil, skill web-animation-skills):**
- Transisi halaman: React `<ViewTransition>` (Next 16) — maju/mundur geser 32px, pindah tab crossfade
  + naik 8px, ≤ 300 ms; header/rail/bar bawah ditambatkan.
- Umpan balik: tekan tombol `scale(0.97)` 150 ms; indikator tab & segmen meluncur (`layoutId`).
- Perubahan saldo: nilai akhir langsung tampil, lalu sorotan opacity + chip selisih (`+Rp50.000`) —
  angka tidak "berlari".
- Reduced motion: bertingkat — geser/skala dibuang, fade ≤ 150 ms dipertahankan.

---

## Redesign v2 (2026-10-30) — gaya bersih ala AuthKit

Bagian ini **menggantikan** baris "Warna tombol utama", "Radius", dan "Gelap netral" di tabel
"Penyesuaian Tally" di atas. Sumber visual: kanvas desain "Tally Redesign" (kolom "Sesudah v2"),
terinspirasi gaya halaman AuthKit (WorkOS) — hanya gayanya, bukan merek atau isinya.
Token final tetap di `apps/web/src/app/globals.css`.

| Hal | Sebelumnya | v2 | Alasan |
| --- | --- | --- | --- |
| Tombol utama | Hijau `#047857` | **Indigo `#5B5BD6`** + teks putih (5,4:1) | Hijau sudah berarti "akan menerima". Tombol dan uang tidak boleh berbagi warna. |
| Uang | `#047857` / `#DC2626` | Menerima `#0F7B53`, membayar `#C9372C` (≥ 5:1 di putih) | Tetap hijau/merah, selalu disertai tanda +/− dan arah batang (bukan warna saja). |
| Latar & garis | Slate `#F8FAFC`, garis mint `#E1F2ED` | Latar `#F9F9FB`, kartu putih, garis tipis `#E8E8EC` | Netral, tidak bersaing dengan warna uang. |
| Status terpilih | `bg-secondary` hijau pucat | `brand-soft #EDEEFE` + `brand-ink #3E3EB0` | Chip, tab aktif, label "kamu". |
| Aksi kedua yang kuat | — | Varian tombol `strong` (tinta gelap) | Mis. "Sudah transfer · Lunasi", agar tidak ada dua tombol indigo bersaing. |
| Radius | Kartu 20px | Kartu 16px, kontrol 8–12px, tombol pil | Lebih rapat, cocok dengan garis tipis. |
| Navigasi desktop | Rail ikon 64px + tab di bawah header | **Sidebar 248px** (≥ lg): grup aktif, menu grup, grup lain, akun; bar atas berisi jejak + "Catat pengeluaran" | Satu layar penuh di PC tanpa terpotong. |
| Navigasi ponsel | 4 tab + tombol + bulat | 4 tab + pil **"Catat"** di tengah, badge jumlah transfer milikku di Settle up | Label teks lebih jelas daripada ikon +. Berlaku di bawah lg (termasuk tablet). |
| Dashboard | Kartu posisi + daftar "Belum lunas" | Strip angka (posisi · belum lunas · anggota), kartu **Transfer berikutnya** (rekening + Lunasi), saldo grup, tabel transaksi (PC) / daftar (ponsel) | Satu langkah berikutnya yang jelas; daftar lengkap tetap di Settle up. |
| Form catat | Satu kolom | PC: formulir kiri, pratinjau + Simpan kanan (menempel) | Hasil hitungan selalu terlihat saat mengisi. |
| Landing | Judul rata kiri, struk interaktif di hero | Judul rata tengah dua kalimat, tumpukan kartu UI di depan cahaya bergaris (`.glow-stripes`), grid fitur garis tipis, bento 2×2 dengan contoh UI | Struk interaktif tetap ada di bagian "Coba sendiri". |

**Mode gelap:** tetap gelap netral (`#111113`), indigo dinaikkan ke `#9B9EF0` dengan teks gelap,
cahaya bergaris diredupkan (opacity 0,18).

**Biaya Firestore baru:** sidebar memakai query "grup saya" yang sama dengan halaman Grup saya
(maks 50 dokumen). SDK berbagi listener untuk query identik, jadi di halaman itu tidak ada
pembacaan tambahan; di halaman grup ada satu listener ≤ 50 dokumen grup (+1 per perubahan).

## Buku patungan (November 2026)

Beranda, formulir akun, dan ruang grup memakai latar kertas hangat (#F8F7F2), tinta gelap (#222720), dan biru (#304DC4) untuk aksi. Judul halaman memakai Instrument Serif. Plus Jakarta Sans dipakai untuk kontrol, nama anggota, dan semua nominal rupiah. Warna saldo tetap menyatakan perlu membayar atau akan menerima.

Beranda dan halaman akun menampilkan struk HTML di atas bidang biru berkisi. CSS membentuk celah printer dan tepi kertas. Nominal mengikuti harga awal kalkulator. Di beranda ponsel, struk mengikuti teks dan kedua aksi utama. Di ruang grup, kartu posisi pribadi mendahului transfer dan anggota. Pratinjau “Bagian tiap orang” di formulir memakai garis atas biru dan pemisah total seperti struk. Semua warna antarmuka mempunyai padanan mode gelap.

## Rombak visual Tally (28 November 2026)

Palet berikut berlaku untuk UI baru. Aplikasi memakai terong (#2E1B43), ungu (#5C348A), lilac (#EEE1FA), dan latar terang (#F8F5FB). Mode gelap memakai latar #1A1422 dan aksi lilac #D7B9F6. Status keuangan tetap diberi label dan warna semantik. Limau (#E1F78C) menandai aksen di latar gelap. Judul memakai Bricolage Grotesque. Teks kontrol dan nominal memakai Plus Jakarta Sans.

Beranda memperlihatkan struk CSS, lalu tiga langkah dari pencatatan hingga pelunasan. Di desktop, ilustrasi contoh berubah mengikuti langkah yang sedang dibaca. Di ponsel dan mode Kurangi Gerakan, tiap langkah menampilkan contohnya langsung. Kalkulator menggunakan data contoh yang sama. Ruang grup memakai kartu saldo utama, ringkasan grup, dan permukaan yang lebih ringan untuk tabel dan formulir.

## Palet pinus dan tata letak ruang kerja

Palet ini menggantikan palet rombak sebelumnya. Warna utama #225A47, permukaan terang #F5F3EA, dan area kontras tinggi #13362C. Jingga #F8BF76 dipakai pada panggung struk dan tombol penutup. Mint terang digunakan pada aksi di mode gelap. Token di `globals.css` menerapkan warna ke komponen bersama.

Beranda dimulai dengan judul terpusat, panggung simulasi struk, kalkulator, lalu tiga kartu panduan. Ruang kerja desktop memakai bilah navigasi atas dan tab horizontal di dalam grup. Daftar grup memakai baris, sementara ringkasan mengelompokkan saldo pribadi dan statistik, tindakan transfer, aktivitas terkini, serta saldo anggota. Di ponsel, navigasi grup tetap berada di bagian bawah layar.
