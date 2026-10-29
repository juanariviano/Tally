import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { BalancesFragment, QuickEntryFragment, TransferFragment } from "@/components/landing/fragments";
import { HeaderCta, SignInLink } from "@/components/landing/header-cta";
import { LiveReceipt } from "@/components/landing/live-receipt";
import { Reveal } from "@/components/landing/reveal";

const STEPS = [
  {
    title: "Catat dalam beberapa ketukan",
    body: "Ketik satu kalimat seperti “Bensin 150rb”, atau foto struknya. Pilih siapa yang bayar dan cara bagi: rata, nominal per orang, per item struk, atau untuk satu orang.",
    figure: <QuickEntryFragment />,
  },
  {
    title: "Saldo semua orang, selalu terbaru",
    body: "Setiap pengeluaran langsung mengubah saldo grup di ponsel semua anggota. Hijau berarti akan menerima, merah berarti perlu membayar.",
    figure: <BalancesFragment />,
  },
  {
    title: "Transfer sesedikit mungkin",
    body: "Settle up kapan saja — tiap minggu saat liburan panjang, atau tiap akhir bulan di kos. Nomor rekening penerima tinggal disalin; tandai lunas, bukti bayar opsional.",
    figure: <TransferFragment />,
  },
];

const CLAIMS = [
  {
    title: "PB1 dan service dibagi adil",
    body: "Pajak, service, dan diskon dibagi sebanding pesanan masing-masing. Yang cuma pesan es teh tidak ikut menanggung pajak udang bakar.",
  },
  {
    title: "Teman tanpa akun tetap ikut",
    body: "Kirim tautan lewat WhatsApp; temanmu cukup mengisi nama. Belum sempat bergabung? Namanya tetap bisa dicatat lebih dulu.",
  },
  {
    title: "Bank dan e-wallet lokal",
    body: "BCA, Mandiri, BRI, BNI, GoPay, DANA, OVO, ShopeePay — nomor tujuan tinggal disalin dari daftar transfer.",
  },
  {
    title: "Pengingat yang sopan",
    body: "Yang belum bayar diingatkan otomatis sesuai jadwal dari admin, atau kirim sendiri lewat WhatsApp dengan satu ketukan.",
  },
  {
    title: "Tetap jalan saat sinyal hilang",
    body: "Catat di warung tanpa sinyal; Tally mengirimnya begitu online lagi — tanpa tercatat dua kali.",
  },
  {
    title: "Grup ditutup saat semua lunas",
    body: "Grup tidak bisa ditutup selama masih ada transfer yang belum lunas. Catatan rapi sampai rupiah terakhir.",
  },
];

export default function LandingPage() {
  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip">
      <noscript>
        <style>{`[data-reveal]{opacity:1!important;transform:none!important}`}</style>
      </noscript>

      <header className="pt-safe mx-auto flex h-18 w-full max-w-6xl items-center justify-between gap-4 px-4 md:px-8">
        <Link href="/" aria-label="Tally — beranda">
          <Logo />
        </Link>
        <nav aria-label="Navigasi halaman" className="flex items-center gap-1">
          <a href="#cara-kerja" className="hidden h-11 items-center rounded-full px-4 text-[0.9375rem] font-semibold hover:bg-accent md:inline-flex">
            Cara kerja
          </a>
          <a href="#fitur" className="hidden h-11 items-center rounded-full px-4 text-[0.9375rem] font-semibold hover:bg-accent md:inline-flex">
            Fitur
          </a>
          <SignInLink />
        </nav>
      </header>

      <main className="flex flex-col">
        {/* Layar pertama: apa ini + satu aksi utama + satu hal yang hidup (kalkulator struk). */}
        <section className="mx-auto flex w-full max-w-6xl flex-col gap-10 px-4 pt-8 pb-20 md:px-8 md:pt-16 lg:gap-14 lg:pb-32">
          <Reveal>
            <h1 className="max-w-[16ch] text-[clamp(2.75rem,8vw,6.5rem)] leading-[0.95] font-extrabold tracking-[-0.045em] text-balance lg:max-w-none">
              Patungan beres, tanpa ribet.
            </h1>
          </Reveal>
          <div className="grid gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="flex flex-col gap-7 lg:col-span-4">
              <Reveal delay={1}>
                <p className="text-lg leading-relaxed text-pretty md:text-xl">
                  Catat siapa bayar apa bareng teman kos atau teman trip. Tally menghitung bagian tiap orang — PB1 dan
                  service-nya juga — lalu bikin daftar transfer yang tinggal ditandai lunas.
                </p>
              </Reveal>
              <Reveal delay={2} className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center gap-3">
                  <HeaderCta size="lg" />
                  <a
                    href="#coba"
                    className="inline-flex h-12 items-center rounded-full px-5 text-base font-semibold text-foreground hover:bg-accent"
                  >
                    Coba hitung struk
                  </a>
                </div>
                <p className="text-sm text-muted-foreground">Teman yang diundang cukup isi nama — tanpa wajib daftar.</p>
              </Reveal>
            </div>
            <Reveal delay={2} className="lg:col-span-8" as="div">
              <div id="coba" className="scroll-mt-24 rounded-[2rem] bg-secondary p-3 md:p-4">
                <LiveReceipt />
              </div>
            </Reveal>
          </div>
        </section>

        <section id="cara-kerja" className="scroll-mt-16 bg-card py-20 md:py-32" aria-labelledby="cara-kerja-judul">
          <div className="mx-auto flex w-full max-w-6xl flex-col gap-14 px-4 md:px-8">
            <Reveal>
              <h2 id="cara-kerja-judul" className="max-w-3xl text-[clamp(2rem,4.6vw,3.5rem)] leading-[1.02] font-extrabold tracking-[-0.035em]">
                Dari struk ke transfer, tiga langkah.
              </h2>
            </Reveal>
            <ol className="grid gap-12 md:grid-cols-3 md:gap-8">
              {STEPS.map((step, i) => (
                <Reveal key={step.title} as="li" delay={i} className="flex flex-col gap-5">
                  <div className="rounded-[1.75rem] bg-background p-3">{step.figure}</div>
                  <div className="flex flex-col gap-2">
                    <h3 className="text-xl font-bold tracking-[-0.02em]">{step.title}</h3>
                    <p className="text-[0.9375rem] leading-relaxed text-pretty text-muted-foreground">{step.body}</p>
                  </div>
                </Reveal>
              ))}
            </ol>
          </div>
        </section>

        <section id="fitur" className="scroll-mt-16 py-20 md:py-32" aria-labelledby="fitur-judul">
          <div className="mx-auto grid w-full max-w-6xl gap-12 px-4 md:px-8 lg:grid-cols-12">
            <Reveal className="lg:col-span-4">
              <h2 id="fitur-judul" className="text-[clamp(2rem,4.6vw,3.5rem)] leading-[1.02] font-extrabold tracking-[-0.035em] text-balance">
                Dibuat untuk cara kita patungan.
              </h2>
            </Reveal>
            <ul className="grid gap-x-10 gap-y-10 sm:grid-cols-2 lg:col-span-8">
              {CLAIMS.map((claim, i) => (
                <Reveal key={claim.title} as="li" delay={i % 2} className="flex flex-col gap-2">
                  <h3 className="text-lg font-bold tracking-[-0.015em]">{claim.title}</h3>
                  <p className="text-[0.9375rem] leading-relaxed text-pretty text-muted-foreground">{claim.body}</p>
                </Reveal>
              ))}
            </ul>
          </div>
        </section>

        <section className="bg-foreground py-20 text-background md:py-28" aria-labelledby="jujur-judul">
          <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 md:px-8 lg:grid-cols-12">
            <Reveal className="lg:col-span-5">
              <h2 id="jujur-judul" className="text-[clamp(2rem,4.6vw,3.5rem)] leading-[1.02] font-extrabold tracking-[-0.035em] text-balance">
                Hitungannya bisa dicek.
              </h2>
            </Reveal>
            <div className="flex flex-col gap-6 lg:col-span-7">
              <Reveal delay={1}>
                <p className="text-lg leading-relaxed text-pretty opacity-90">
                  Semua nominal disimpan sebagai rupiah bulat, jadi tidak ada pecahan yang hilang. Sisa pembagian jatuh ke anggota
                  yang paling awal bergabung, sehingga totalnya selalu pas sampai rupiah terakhir.
                </p>
              </Reveal>
              <Reveal delay={2}>
                <p className="money rounded-2xl bg-background/10 px-5 py-4 text-lg font-semibold">
                  Rp100.000 ÷ 3 = Rp33.334 + Rp33.333 + Rp33.333
                </p>
              </Reveal>
              <Reveal delay={3}>
                <p className="text-[0.9375rem] leading-relaxed text-pretty opacity-80">
                  Daftar transfer dibuat dengan mencocokkan yang paling berutang dengan yang paling berpiutang. Hasilnya paling
                  banyak satu transfer lebih sedikit dari jumlah orangnya — cukup sedikit untuk dibereskan dalam sekali duduk.
                </p>
              </Reveal>
            </div>
          </div>
        </section>

        <section className="py-20 md:py-28" aria-labelledby="ajak-judul">
          <div className="mx-auto flex w-full max-w-6xl flex-col items-start gap-6 px-4 md:px-8">
            <Reveal>
              <h2 id="ajak-judul" className="text-[clamp(2rem,4.6vw,3.5rem)] leading-[1.02] font-extrabold tracking-[-0.035em]">
                Ajak grupmu sekarang.
              </h2>
            </Reveal>
            <Reveal delay={1}>
              <p className="max-w-xl text-lg text-pretty text-muted-foreground">
                Buat grup, kirim tautan ke grup WhatsApp, lalu catat pengeluaran pertama. Gratis.
              </p>
            </Reveal>
            <Reveal delay={2}>
              <HeaderCta size="lg" />
            </Reveal>
          </div>
        </section>
      </main>

      <footer className="pb-safe bg-secondary">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 pt-14 pb-10 md:px-8">
          <p className="pb-[0.12em] text-[clamp(4.5rem,18vw,13rem)] leading-[0.85] font-extrabold tracking-[-0.06em] text-secondary-foreground" aria-hidden>
            Tally
          </p>
          <div className="flex flex-wrap items-center justify-between gap-4 text-sm text-secondary-foreground">
            <p>Pengeluaran bersama untuk teman kos dan teman trip di Indonesia.</p>
            <nav aria-label="Tautan kaki" className="flex gap-5 font-semibold">
              <Link href="/masuk">Masuk</Link>
              <Link href="/daftar">Daftar</Link>
            </nav>
          </div>
        </div>
      </footer>
    </div>
  );
}
