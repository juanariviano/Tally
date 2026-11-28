import { ArrowDownIcon, ArrowUpIcon, ChevronDownIcon, CheckIcon, ReceiptTextIcon } from "lucide-react";
import Link from "next/link";
import { ViewTransition } from "react";
import { formatRupiah } from "@tally/core";
import { MemberAvatar } from "@/components/members/member-avatar";
import { calculateLunchReceipt, people, sharedDish } from "@/components/landing/receipt-example";
import { Logo } from "@/components/brand/logo";
import { LunchReceipt } from "@/components/landing/lunch-receipt";
import { HeaderCta, SignInLink } from "@/components/landing/header-cta";
import { ExpenseStory } from "@/components/landing/expense-story";
import { Reveal } from "@/components/landing/reveal";
import { LiveReceipt } from "@/components/landing/live-receipt";

import "./landing.css";

const example = calculateLunchReceipt(people, sharedDish.price, true, true);

const questions = [
  {
    title: "Apakah semua teman perlu membuat akun?",
    answer:
      "Kamu perlu akun untuk membuat grup. Teman yang diundang cukup membuka tautan dan mengisi nama untuk bergabung.",
  },
  {
    title: "Bagaimana kalau satu struk dibayar beberapa orang?",
    answer:
      "Pilih semua yang membayar dan isi nominal masing-masing. Tally menghitung saldo setiap orang berdasarkan pembayaran dan bagiannya.",
  },
  {
    title: "Bagaimana Tally membagi sisa rupiah?",
    answer:
      "Tally menghitung dalam rupiah bulat. Kalau pembagian menyisakan satu atau dua rupiah, anggota yang bergabung lebih dulu mendapat bagian sisa sehingga total tetap pas.",
  },
  {
    title: "Bisakah saya mencatat saat offline?",
    answer:
      "Bisa. Pengeluaran yang kamu simpan masuk ke antrean di perangkat ini. Tally mengirimkannya saat koneksi kembali.",
  },
];

export default function LandingPage() {
  return (
    <div className="landing">
      <a href="#utama" className="skip-link">
        Langsung ke konten
      </a>
      <div className="landing-progress" aria-hidden />
      <header className="nav landing-header">
        <div className="wrap landing-nav">
          <Link href="/" aria-label="Tally — beranda">
            <ViewTransition name="public-tally-logo" default="none" share="public-brand"><Logo /></ViewTransition>
          </Link>
          <nav aria-label="Navigasi halaman" className="landing-links">
            <a href="#cara-kerja">Cara kerja</a>
            <a href="#coba">Kalkulator</a>
            <a href="#fitur">Tanya jawab</a>
          </nav>
          <SignInLink />
        </div>
      </header>

      <main id="utama">
        <section className="hero-section" aria-labelledby="hero-judul">
          <div className="wrap landing-hero">
            <div className="hero-copy">
              <h1 id="hero-judul">Bagi tagihan.<br /><em>Beres bareng.</em></h1>
              <p className="hero-lead">Catat siapa yang bayar, bagi tagihan sesuai pesanan, dan lihat siapa perlu transfer.</p>
              <div className="hero-actions">
                <HeaderCta size="lg" />
                <a href="#coba" className="try-link">Coba hitung struk <ArrowDownIcon size={16} aria-hidden /></a>
              </div>
            </div>

            <div className="hero-board">
              <section className="hero-summary" aria-labelledby="contoh-bagian">
                <p className="hero-summary-label"><ReceiptTextIcon size={17} aria-hidden /> Contoh patungan</p>
                <h2 id="contoh-bagian">Bagian makan siang</h2>
                <ul>
                  {example.shares.map(({ memberId, amount }, index) => {
                    const person = people[index]!;
                    return (
                      <li key={memberId}>
                        <MemberAvatar member={{ displayName: person.name, order: person.order }} />
                        <span>{person.name}</span>
                        <strong className="money">{formatRupiah(amount)}</strong>
                      </li>
                    );
                  })}
                </ul>
                <p className="hero-summary-foot"><CheckIcon size={17} aria-hidden /> Total sudah termasuk pajak dan biaya layanan.</p>
              </section>

              <div className="hero-visual">
                <div className="hero-orbit" aria-hidden />
                <LunchReceipt />
              </div>
            </div>
            <p className="hero-note">Teman cukup gabung lewat tautan.</p>
          </div>
        </section>

        <section id="coba" aria-labelledby="coba-judul" className="calculator-section">
          <div className="wrap">
            <Reveal className="section-intro">
              <h2 id="coba-judul">
                Coba bagi <em>struk.</em>
              </h2>
              <p>
                Ubah harga pesanan atau pilih siapa yang bayar. Bagian tiap orang dan daftar transfer langsung ikut
                berubah.
              </p>
            </Reveal>
            <LiveReceipt />
          </div>
        </section>

        <ExpenseStory />

        <section id="fitur" aria-labelledby="faq-judul" className="faq-section">
          <div className="wrap faq-layout">
            <div className="flex flex-col items-start gap-6">
              <h2 id="faq-judul">Seputar <em>Tally.</em></h2>
            </div>
            <div>
              {questions.map(({ title, answer }) => (
                <details key={title} className="faq-item">
                  <summary>
                    {title}
                    <ChevronDownIcon aria-hidden size={18} />
                  </summary>
                  <p>{answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
        <section className="landing-final" aria-labelledby="landing-final-title">
          <Reveal className="wrap">
            <h2 id="landing-final-title">Catat patungan <em>pertamamu.</em></h2>
            <HeaderCta size="lg" />
          </Reveal>
        </section>
      </main>
      <footer className="closing">
        <div className="wrap landing-footer">
          <Link href="/" aria-label="Tally — beranda">
            <Logo />
          </Link>
          <a className="footer-top" href="#utama">
            Kembali ke atas <ArrowUpIcon size={15} aria-hidden />
          </a>
        </div>
      </footer>
    </div>
  );
}
