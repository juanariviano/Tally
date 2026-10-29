import { ArrowLeftRightIcon, CalculatorIcon, ChevronRightIcon, CircleCheckIcon, ReceiptTextIcon, ScaleIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/brand/logo";
import {
  BalancesFragment,
  HeroReceiptCard,
  MathFragment,
  QuickEntryFragment,
  SettleStatusFragment,
  TransferFragment,
  UiFrame,
} from "@/components/landing/fragments";
import { HeaderCta, SignInLink } from "@/components/landing/header-cta";
import { LiveReceipt } from "@/components/landing/live-receipt";
import { Reveal } from "@/components/landing/reveal";

const CHECKLIST = [
  {
    title: "Catat cepat",
    items: [
      "Ketik satu kalimat: “Bensin 150rb”",
      "Foto struk, AI yang membaca",
      "Rata, nominal, per item, atau 1 orang",
      "Satu nota dibayar beberapa orang",
      "Tetap jalan saat sinyal hilang",
    ],
  },
  {
    title: "Hitung adil",
    items: [
      "PB1 & service sebanding pesanan",
      "Diskon dibagi dengan cara yang sama",
      "Rupiah bulat, total selalu pas",
      "Saldo semua orang langsung terbaru",
      "Riwayat ubah & hapus tercatat",
    ],
  },
  {
    title: "Lunas rapi",
    items: [
      "Transfer sesedikit mungkin",
      "Settle up kapan saja, berkali-kali",
      "Penerima yang mengonfirmasi lunas",
      "Bukti bayar opsional",
      "Pengingat sopan untuk yang lupa",
    ],
  },
];

const BENTO: { icon: typeof ReceiptTextIcon; eyebrow: string; title: string; body: string; figure: ReactNode }[] = [
  {
    icon: ReceiptTextIcon,
    eyebrow: "Catat",
    title: "Dalam beberapa ketukan",
    body: "Ketik satu kalimat, atau foto struknya. Pilih siapa yang bayar dan cara bagi: rata, nominal per orang, per item struk, atau untuk satu orang.",
    figure: <QuickEntryFragment />,
  },
  {
    icon: ScaleIcon,
    eyebrow: "Saldo",
    title: "Selalu terbaru di semua HP",
    body: "Setiap pengeluaran langsung mengubah saldo grup. Batang ke kanan berarti akan menerima, ke kiri berarti perlu membayar.",
    figure: <BalancesFragment />,
  },
  {
    icon: ArrowLeftRightIcon,
    eyebrow: "Settle up",
    title: "Transfer sesedikit mungkin",
    body: "Yang berutang menekan Lunasi, penerima mengonfirmasi. Grup baru bisa ditutup saat semua transfer lunas.",
    figure: <SettleStatusFragment />,
  },
  {
    icon: CalculatorIcon,
    eyebrow: "Hitungan",
    title: "Bisa dicek sampai rupiah terakhir",
    body: "Semua nominal disimpan sebagai rupiah bulat. Sisa pembagian jatuh ke anggota yang paling awal bergabung, jadi totalnya selalu pas.",
    figure: <MathFragment />,
  },
];

const WALLETS = ["BCA", "Mandiri", "BRI", "BNI", "GoPay", "DANA", "OVO", "ShopeePay"];

const headingClass = "text-[clamp(2rem,3.8vw,3.25rem)] leading-[1.06] font-bold tracking-[-0.04em] text-balance";

export default function LandingPage() {
  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip bg-card">
      <noscript>
        <style>{`[data-reveal]{opacity:1!important;transform:none!important}`}</style>
      </noscript>

      <header className="pt-safe mx-auto flex h-17 w-full max-w-6xl items-center justify-between gap-4 px-4 md:px-6">
        <Link href="/" aria-label="Tally — beranda">
          <Logo />
        </Link>
        <nav aria-label="Navigasi halaman" className="hidden items-center gap-1 md:flex">
          <a href="#fitur" className="inline-flex h-10 items-center rounded-full px-3.5 text-[0.9375rem] font-medium hover:bg-accent">
            Fitur
          </a>
          <a href="#cara-kerja" className="inline-flex h-10 items-center rounded-full px-3.5 text-[0.9375rem] font-medium hover:bg-accent">
            Cara kerja
          </a>
          <a href="#coba" className="inline-flex h-10 items-center rounded-full px-3.5 text-[0.9375rem] font-medium hover:bg-accent">
            Coba hitung
          </a>
        </nav>
        <SignInLink />
      </header>

      <main className="flex flex-col">
        {/* Layar pertama: apa ini + satu aksi utama + contoh hasilnya. */}
        <section aria-labelledby="hero-judul" className="flex flex-col items-center px-4 pt-10 text-center md:px-6 md:pt-20">
          <Reveal>
            <p className="mb-4 text-[clamp(0.9375rem,1.3vw,1.125rem)] font-bold text-primary">Patungan untuk anak kos &amp; teman trip</p>
          </Reveal>
          <Reveal>
            <h1
              id="hero-judul"
              className="max-w-[12ch] text-[clamp(2.5rem,5.4vw,4.75rem)] leading-[1.02] font-bold tracking-[-0.045em] text-balance"
            >
              Patungan beres, tanpa ribet.
            </h1>
          </Reveal>
          <Reveal delay={1}>
            <p className="mt-5 max-w-[33em] text-[clamp(1rem,1.35vw,1.1875rem)] leading-relaxed text-pretty text-muted-foreground">
              Catat siapa bayar apa. Tally menghitung bagian tiap orang — PB1 dan service-nya juga — lalu bikin daftar transfer
              yang tinggal ditandai lunas.
            </p>
          </Reveal>
          <Reveal delay={2} className="mt-8 flex flex-col items-center gap-3.5">
            <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-3">
              <HeaderCta size="lg" />
              <a href="#coba" className="inline-flex h-12 items-center gap-1.5 text-base font-semibold hover:text-primary">
                Coba hitung struk <ChevronRightIcon className="size-4" />
              </a>
            </div>
            <p className="text-sm text-muted-foreground">Teman yang diundang cukup isi nama — tanpa wajib daftar.</p>
          </Reveal>

          <Reveal delay={2} className="relative mt-14 flex w-full max-w-6xl items-start justify-center pb-12">
            <div aria-hidden className="glow-stripes absolute -inset-x-[10%] top-24 h-96" />
            <div
              aria-hidden
              className="relative z-10 mt-14 -mr-16 hidden w-[21rem] rounded-card border bg-card p-5.5 text-left opacity-90 shadow-[0_24px_48px_-28px_rgb(23_6_100/0.22)] lg:block"
            >
              <BalancesFragment title="Saldo grup · Liburan Bali" />
            </div>
            <div className="relative z-20 w-full max-w-[26rem] rounded-[1.125rem] border bg-card p-7 text-left shadow-[0_1px_2px_rgb(16_24_40/0.06),0_40px_72px_-28px_rgb(23_6_100/0.3)]">
              <HeroReceiptCard />
            </div>
            <div
              aria-hidden
              className="relative z-10 mt-14 -ml-16 hidden w-[21rem] rounded-card border bg-card p-5.5 text-left opacity-90 shadow-[0_24px_48px_-28px_rgb(23_6_100/0.22)] lg:block"
            >
              <TransferFragment />
            </div>
          </Reveal>
        </section>

        <section aria-label="Bank dan e-wallet" className="flex flex-col items-center gap-5 px-4 pt-6 text-center">
          <p className="text-sm text-muted-foreground">Nomor tujuan tinggal disalin — bank dan e-wallet yang dipakai sehari-hari</p>
          <ul className="flex flex-wrap justify-center gap-x-[clamp(1.5rem,3.4vw,3rem)] gap-y-3.5 text-[1.1875rem] font-extrabold tracking-[-0.02em] text-muted-foreground">
            {WALLETS.map((name) => (
              <li key={name}>{name}</li>
            ))}
          </ul>
        </section>

        <section id="fitur" aria-labelledby="fitur-judul" className="scroll-mt-16 pt-[clamp(5rem,8vw,7.5rem)]">
          <div className="mx-auto w-full max-w-6xl px-4 md:px-6">
            <Reveal>
              <h2 id="fitur-judul" className={`text-center ${headingClass}`}>
                Semua urusan patungan.
                <br />
                Sudah beres.
              </h2>
            </Reveal>
            <ul className="mt-12 grid gap-px border bg-border sm:grid-cols-2 lg:grid-cols-3">
              {CHECKLIST.map((column, i) => (
                <Reveal key={column.title} as="li" delay={i} className="flex flex-col gap-4.5 bg-card px-7 py-8">
                  <h3 className="text-base font-bold">{column.title}</h3>
                  <ul className="flex flex-col gap-3 text-[0.9375rem]">
                    {column.items.map((item) => (
                      <li key={item} className="flex gap-2.5">
                        <CircleCheckIcon aria-hidden className="mt-0.5 size-[1.125rem] shrink-0 fill-foreground text-card" />
                        {item}
                      </li>
                    ))}
                  </ul>
                </Reveal>
              ))}
            </ul>
          </div>
        </section>

        <section id="cara-kerja" aria-labelledby="cara-kerja-judul" className="scroll-mt-16 pt-[clamp(5rem,8vw,7.5rem)]">
          <div className="mx-auto flex w-full max-w-6xl flex-col items-center gap-4 px-4 text-center md:px-6">
            <Reveal>
              <h2 id="cara-kerja-judul" className={headingClass}>
                Dari struk ke transfer.
                <br />
                Semua tercatat.
              </h2>
            </Reveal>
            <Reveal delay={1}>
              <p className="max-w-[34em] text-[1.0625rem] leading-relaxed text-pretty text-muted-foreground">
                Satu grup untuk satu kos atau satu trip — berminggu-minggu pun tetap rapi sampai rupiah terakhir.
              </p>
            </Reveal>
          </div>
          <div className="mx-auto mt-12 w-full max-w-6xl px-4 md:px-6">
            <ul className="grid gap-px border bg-border md:grid-cols-2">
              {BENTO.map((cell, i) => {
                const Icon = cell.icon;
                return (
                  <Reveal key={cell.eyebrow} as="li" delay={i % 2} className="flex flex-col gap-2.5 bg-card p-[clamp(1.5rem,3vw,2.5rem)]">
                    <span className="inline-flex items-center gap-2 text-sm text-muted-foreground">
                      <Icon className="size-4" aria-hidden /> {cell.eyebrow}
                    </span>
                    <h3 className="text-[1.375rem] font-bold tracking-[-0.02em]">{cell.title}</h3>
                    <p className="max-w-[30em] text-[0.9375rem] leading-relaxed text-pretty text-muted-foreground">{cell.body}</p>
                    <UiFrame className="mt-4.5">{cell.figure}</UiFrame>
                  </Reveal>
                );
              })}
            </ul>
          </div>
        </section>

        <section id="coba" aria-labelledby="coba-judul" className="scroll-mt-16 pt-[clamp(5rem,8vw,7.5rem)]">
          <div className="mx-auto flex w-full max-w-6xl flex-col gap-10 px-4 md:px-6">
            <Reveal className="flex flex-col items-center gap-4 text-center">
              <h2 id="coba-judul" className={headingClass}>
                Coba sendiri.
                <br />
                Ubah angkanya.
              </h2>
              <p className="max-w-[34em] text-[1.0625rem] leading-relaxed text-pretty text-muted-foreground">
                Dihitung dengan fungsi yang sama persis dengan server Tally — PB1 dan service dibagi sebanding pesanan.
              </p>
            </Reveal>
            <Reveal delay={1}>
              <div className="rounded-[1.25rem] border bg-raised p-3 md:p-4">
                <LiveReceipt />
              </div>
            </Reveal>
          </div>
        </section>

        <section
          aria-labelledby="ajak-judul"
          className="relative mt-[clamp(5rem,8vw,7.5rem)] overflow-hidden px-4 py-[clamp(4.5rem,8vw,7.5rem)] text-center md:px-6"
        >
          <div aria-hidden className="glow-stripes glow-stripes-bottom absolute inset-0" />
          <div className="relative flex flex-col items-center gap-4">
            <Reveal>
              <h2 id="ajak-judul" className={headingClass}>
                Ajak grupmu sekarang.
              </h2>
            </Reveal>
            <Reveal delay={1}>
              <p className="max-w-[30em] text-[1.0625rem] leading-relaxed text-pretty text-muted-foreground">
                Buat grup, kirim tautan ke grup WhatsApp, lalu catat pengeluaran pertama. Gratis.
              </p>
            </Reveal>
            <Reveal delay={2} className="mt-3">
              <HeaderCta size="lg" />
            </Reveal>
          </div>
        </section>
      </main>

      <footer className="pb-safe border-t">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-4 px-4 pt-7 pb-9 md:px-6">
          <div className="flex flex-wrap items-center gap-3">
            <Logo />
            <p className="text-sm text-muted-foreground">Pengeluaran bersama untuk teman kos dan teman trip di Indonesia.</p>
          </div>
          <nav aria-label="Tautan kaki" className="flex gap-1 text-sm font-semibold">
            <Link href="/masuk" className="inline-flex h-10 items-center rounded-full px-3 hover:bg-accent">
              Masuk
            </Link>
            <Link href="/daftar" className="inline-flex h-10 items-center rounded-full px-3 hover:bg-accent">
              Daftar
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
