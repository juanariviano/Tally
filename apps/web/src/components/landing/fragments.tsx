import { CameraIcon, CheckIcon, CopyIcon } from "lucide-react";
import type { ReactNode } from "react";
import {
  allocateProportional,
  computeBalances,
  formatRupiah,
  formatRupiahSigned,
  settleBalances,
  splitEvenly,
} from "@tally/core";
import { LogoMark } from "@/components/brand/logo";
import { MemberAvatar } from "@/components/members/member-avatar";

/*
 * Potongan antarmuka Tally yang asli (dibangun dari komponen yang sama dengan aplikasi),
 * dipakai sebagai "gambar" di landing page. Angkanya dihitung dengan @tally/core, bukan diketik.
 */

const TRIP = [
  { name: "Juan", order: 0, value: 1_337_500 },
  { name: "Citra", order: 2, value: 412_000 },
  { name: "Budi", order: 1, value: -655_000 },
  { name: "Dewi", order: 3, value: -1_094_500 },
];
// Jumlah semua saldo = 0 (invarian 3).
console.assert(TRIP.reduce((s, p) => s + p.value, 0) === 0, "fragmen saldo harus berjumlah nol");

/** Bingkai abu-abu tipis di sekeliling contoh UI (gaya v2). */
export function UiFrame({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={`rounded-[0.875rem] border bg-raised p-3 ${className ?? ""}`}>
      <div data-ui className="rounded-[0.625rem] border bg-card p-4 shadow-[0_1px_2px_rgb(16_24_40/0.05)]" aria-hidden>
        {children}
      </div>
    </div>
  );
}

export function QuickEntryFragment() {
  return (
    <div className="flex flex-col gap-2.5">
      <span className="text-xs font-bold">Untuk apa?</span>
      <span className="flex h-10 items-center justify-between rounded-lg border border-input pr-2.5 pl-3 text-sm">
        Bensin 150rb
        <span className="money inline-flex h-5.5 items-center rounded-full bg-brand-soft px-2 text-[0.6875rem] font-extrabold text-brand-ink">
          Rp150.000
        </span>
      </span>
      <span className="flex h-9.5 items-center justify-center rounded-lg bg-foreground text-[0.8125rem] font-bold text-background">
        Simpan · bagi rata 4 orang
      </span>
      <span className="flex items-center gap-2.5 text-[0.625rem] font-bold tracking-[0.08em] text-muted-foreground">
        <span className="h-px flex-1 bg-border" />
        ATAU
        <span className="h-px flex-1 bg-border" />
      </span>
      <span className="flex h-9.5 items-center justify-center gap-2 rounded-lg border text-[0.8125rem] font-bold">
        <CameraIcon className="size-4" /> Foto struk
      </span>
    </div>
  );
}

export function BalancesFragment({ title }: { title?: string }) {
  const max = Math.max(...TRIP.map((p) => Math.abs(p.value)));
  return (
    <div className="flex flex-col gap-3">
      {title && <p className="text-sm font-bold">{title}</p>}
      {TRIP.map((p) => (
        <div key={p.name} className="flex flex-col gap-1.5">
          <span className="flex items-center justify-between gap-3 text-[0.8125rem]">
            <span className="flex items-center gap-2 font-semibold">
              <MemberAvatar member={{ displayName: p.name, order: p.order }} size="xs" />
              {p.name}
            </span>
            <span className={`money font-bold ${p.value > 0 ? "text-positive" : "text-negative"}`}>{formatRupiahSigned(p.value)}</span>
          </span>
          <span className="flex h-1.5">
            <span className="flex flex-1 justify-end bg-muted">
              {p.value < 0 && <span className="h-full rounded-l-full bg-negative" style={{ width: `${(Math.abs(p.value) / max) * 100}%` }} />}
            </span>
            <span className="w-0.5 bg-foreground" />
            <span className="flex-1 bg-muted">
              {p.value > 0 && <span className="block h-full rounded-r-full bg-positive" style={{ width: `${(p.value / max) * 100}%` }} />}
            </span>
          </span>
        </div>
      ))}
    </div>
  );
}

export function TransferFragment() {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2.5">
        <MemberAvatar member={{ displayName: "Dewi", order: 3 }} size="sm" />
        <span className="flex-1 text-sm font-bold">Dewi transfer ke Juan</span>
      </div>
      <span className="money text-2xl font-bold tracking-[-0.03em]">{formatRupiah(1_094_500)}</span>
      <div className="flex items-center justify-between rounded-[0.625rem] border bg-raised px-3 py-2">
        <span>
          <span className="block text-xs text-muted-foreground">BCA · a.n. Juan</span>
          <span className="money block text-sm font-bold">8730 123 456</span>
        </span>
        <span className="inline-flex items-center gap-1.5 text-xs font-bold">
          <CopyIcon className="size-3.5" /> Salin
        </span>
      </div>
      <span className="flex h-9.5 items-center justify-center gap-1.5 rounded-lg bg-foreground text-[0.8125rem] font-bold text-background">
        <CheckIcon className="size-4" /> Konfirmasi diterima
      </span>
    </div>
  );
}

const STATUSES = [
  { from: "Dewi", to: "Juan", amount: 1_094_500, label: "Lunas", tone: "bg-positive-soft text-positive-ink" },
  { from: "Budi", to: "Citra", amount: 412_000, label: "Menunggu konfirmasi", tone: "bg-warning-soft text-warning-ink" },
  { from: "Budi", to: "Juan", amount: 243_000, label: "Belum dibayar", tone: "bg-negative-soft text-negative-ink" },
];

export function SettleStatusFragment() {
  return (
    <ul className="-my-1 flex flex-col">
      {STATUSES.map((s) => (
        <li key={`${s.from}-${s.to}`} className="flex min-h-12 items-center gap-2.5 border-b border-rule last:border-0">
          <span className="flex flex-1 flex-col text-[0.8125rem]">
            <span className="font-bold">
              {s.from} → {s.to}
            </span>
            <span className="money text-muted-foreground">{formatRupiah(s.amount)}</span>
          </span>
          <span className={`inline-flex h-5.5 items-center rounded-full px-2 text-[0.6875rem] font-extrabold ${s.tone}`}>{s.label}</span>
        </li>
      ))}
    </ul>
  );
}

const MATH_PEOPLE = ["Juan", "Budi", "Citra"];
const MATH_SPLIT = splitEvenly(100_000, MATH_PEOPLE);

export function MathFragment() {
  return (
    <div className="flex flex-col gap-2.5 text-[0.8125rem]">
      <span className="money text-lg font-bold tracking-[-0.02em]">Rp100.000 ÷ 3</span>
      {MATH_SPLIT.map((s, i) => (
        <span key={s.memberId} className="flex items-center justify-between">
          <span className="flex items-center gap-2 font-semibold">
            {s.memberId}
            {i === 0 && (
              <span className="inline-flex h-5 items-center rounded-full bg-brand-soft px-1.5 text-[0.6875rem] font-extrabold text-brand-ink">
                +1 sisa
              </span>
            )}
          </span>
          <span className="money font-bold">{formatRupiah(s.amount)}</span>
        </span>
      ))}
      <span className="flex items-center justify-between border-t border-rule pt-2.5">
        <span className="font-bold">Total</span>
        <span className="flex items-center gap-2">
          <span className="inline-flex h-5 items-center rounded-full bg-positive-soft px-1.5 text-[0.6875rem] font-extrabold text-positive-ink">
            Pas
          </span>
          <span className="money font-bold">{formatRupiah(MATH_SPLIT.reduce((sum, s) => sum + s.amount, 0))}</span>
        </span>
      </span>
    </div>
  );
}

/*
 * Kartu utama hero: contoh tagihan beritem dengan subtotal Rp250.000, service 5% lalu PB1 10%,
 * total Rp288.750, porsi Rp45.000 → Rp51.975. Dihitung dengan fungsi yang sama dengan server.
 */
const HERO_PEOPLE = [
  { id: "juan", name: "Juan", order: 0, items: "Cumi goreng + ⅓ ikan bakar", subtotal: 80_000 },
  { id: "budi", name: "Budi", order: 1, items: "Udang bakar + ⅓ ikan bakar", subtotal: 125_000 },
  { id: "citra", name: "Citra", order: 2, items: "Es teh + ⅓ ikan bakar", subtotal: 45_000 },
];
const HERO_TOTAL = 288_750;
const HERO_SHARES = allocateProportional(
  HERO_TOTAL,
  HERO_PEOPLE.map((p) => ({ memberId: p.id, weight: p.subtotal })),
);
const HERO_TRANSFERS = settleBalances(
  computeBalances([{ payers: [{ memberId: "juan", amount: HERO_TOTAL }], splits: HERO_SHARES }]),
  HERO_PEOPLE.map((p) => p.id),
);

export function HeroReceiptCard() {
  const nameOf = (id: string) => HERO_PEOPLE.find((p) => p.id === id)?.name ?? id;
  return (
    <div data-ui className="flex flex-col gap-3.5" aria-hidden>
      <div className="flex flex-col items-center gap-2.5 text-center">
        <LogoMark className="size-10" title="" />
        <span>
          <span className="block text-lg font-bold tracking-[-0.02em]">Warung Seafood Jimbaran</span>
          <span className="block text-[0.8125rem] text-muted-foreground">4 item · service 5% · PB1 10%</span>
        </span>
      </div>
      <div className="flex flex-col">
        {HERO_PEOPLE.map((p, i) => (
          <div key={p.id} className="flex min-h-12 items-center gap-3 border-b border-rule">
            <MemberAvatar member={{ displayName: p.name, order: p.order }} size="sm" />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-sm font-bold">{p.name}</span>
              <span className="truncate text-xs text-muted-foreground">{p.items}</span>
            </span>
            <span className="money text-sm font-bold">{formatRupiah(HERO_SHARES[i]!.amount)}</span>
          </div>
        ))}
        <div className="flex items-baseline justify-between pt-3">
          <span className="text-sm font-bold">Total</span>
          <span className="money text-xl font-bold tracking-[-0.02em]">{formatRupiah(HERO_TOTAL)}</span>
        </div>
      </div>
      <span className="flex h-11 items-center justify-center rounded-[0.625rem] bg-foreground text-sm font-bold text-background">
        Simpan · Juan yang bayar
      </span>
      <span className="flex items-center gap-3 text-[0.6875rem] font-bold tracking-[0.08em] text-muted-foreground">
        <span className="h-px flex-1 bg-border" />
        LALU
        <span className="h-px flex-1 bg-border" />
      </span>
      <div className="flex flex-col gap-2">
        {HERO_TRANSFERS.map((t) => (
          <span key={`${t.fromMember}-${t.toMember}`} className="flex h-10 items-center justify-between rounded-[0.625rem] border px-3 text-sm">
            <span>
              {nameOf(t.fromMember)} → {nameOf(t.toMember)}
            </span>
            <span className="money font-bold">{formatRupiah(t.amount)}</span>
          </span>
        ))}
      </div>
    </div>
  );
}
