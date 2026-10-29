"use client";

import { cn } from "cn";
import { AnimatePresence, motion } from "motion/react";
import { useMemo, useState } from "react";
import {
  allocateProportional,
  computeBalances,
  formatRupiah,
  groupThousands,
  settleBalances,
  splitEvenly,
} from "@tally/core";
import { MemberAvatar } from "@/components/members/member-avatar";
import { MoneyChange } from "@/components/money/money";
import { DURATION, EASE_OUT, SPRING_SNAPPY } from "@/lib/motion";

/**
 * "Satu hal yang hidup" di landing page: struk warung yang bisa diubah, dihitung dengan
 * fungsi yang SAMA dengan server (@tally/core). Contoh awal = contoh di CLAUDE.md:
 * subtotal Rp250.000 → total Rp288.750 (service 5%, lalu PB1 10%), porsi Rp45.000 → Rp51.975.
 */
const PEOPLE = [
  { id: "juan", name: "Juan", order: 0, item: "Cumi goreng tepung" },
  { id: "budi", name: "Budi", order: 1, item: "Udang bakar + kelapa muda" },
  { id: "citra", name: "Citra", order: 2, item: "Es teh + kerupuk" },
];
const SHARED = { name: "Ikan bakar 1 kg (bertiga)" };

export function LiveReceipt() {
  const [amounts, setAmounts] = useState<Record<string, string>>({ juan: "60000", budi: "105000", citra: "25000" });
  const [sharedPrice, setSharedPrice] = useState("60000");
  const [service, setService] = useState(true);
  const [tax, setTax] = useState(true);
  const [payer, setPayer] = useState("juan");

  const result = useMemo(() => {
    const ids = PEOPLE.map((p) => p.id);
    const shared = splitEvenly(Number(sharedPrice || 0), ids);
    const subtotals = PEOPLE.map((p, i) => Number(amounts[p.id] || 0) + shared[i]!.amount);
    const subtotal = subtotals.reduce((a, b) => a + b, 0);
    // Restoran Indonesia umumnya: service 5% dari subtotal, PB1 10% dari (subtotal + service).
    const serviceFee = service ? Math.round(subtotal * 0.05) : 0;
    const taxFee = tax ? Math.round((subtotal + serviceFee) * 0.1) : 0;
    const total = subtotal + serviceFee + taxFee;
    if (subtotal === 0) return { subtotal, serviceFee, taxFee, total, shares: [], transfers: [] };
    const shares = allocateProportional(
      total,
      PEOPLE.map((p, i) => ({ memberId: p.id, weight: subtotals[i]! })),
    );
    const balances = computeBalances([{ payers: [{ memberId: payer, amount: total }], splits: shares }]);
    return { subtotal, serviceFee, taxFee, total, shares, transfers: settleBalances(balances, ids) };
  }, [amounts, sharedPrice, service, tax, payer]);

  const nameOf = (id: string) => PEOPLE.find((p) => p.id === id)?.name ?? id;

  return (
    <div className="grid gap-4 md:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]" data-ui>
      {/* Struk: benda nyata dari dunia patungan. */}
      <div className="rounded-[1.5rem] bg-card p-5 text-card-foreground md:p-6">
        <p className="text-sm font-semibold">Warung Seafood Jimbaran</p>
        <p className="text-xs text-muted-foreground">Ubah angkanya — bagian tiap orang ikut berubah.</p>
        <ul className="mt-4 flex flex-col gap-2.5">
          {PEOPLE.map((p) => (
            <li key={p.id} className="grid grid-cols-[auto_minmax(0,1fr)_7.5rem] items-center gap-3">
              <MemberAvatar member={{ displayName: p.name, order: p.order }} size="sm" />
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium">{p.item}</span>
                <span className="block text-xs text-muted-foreground">{p.name}</span>
              </span>
              <AmountField
                label={`Harga pesanan ${p.name}`}
                value={amounts[p.id] ?? ""}
                onChange={(v) => setAmounts((a) => ({ ...a, [p.id]: v }))}
              />
            </li>
          ))}
          <li className="grid grid-cols-[auto_minmax(0,1fr)_7.5rem] items-center gap-3">
            <span className="flex size-8 items-center justify-center rounded-full bg-muted text-xs font-bold text-muted-foreground">3</span>
            <span className="truncate text-sm font-medium">{SHARED.name}</span>
            <AmountField label="Harga ikan bakar" value={sharedPrice} onChange={setSharedPrice} />
          </li>
        </ul>
        <dl className="mt-5 flex flex-col gap-1.5 rounded-2xl bg-raised px-4 py-3 text-sm">
          <Row label="Subtotal" value={result.subtotal} />
          <ToggleRow label="Service 5%" checked={service} onChange={setService} value={result.serviceFee} />
          <ToggleRow label="PB1 10%" checked={tax} onChange={setTax} value={result.taxFee} />
          <div className="mt-1 flex items-baseline justify-between text-base font-bold">
            <dt>Total</dt>
            <dd className="money">{formatRupiah(result.total)}</dd>
          </div>
        </dl>
      </div>

      {/* Hasil: bagian tiap orang + siapa transfer ke siapa. */}
      <div className="flex flex-col gap-4 rounded-[1.5rem] bg-primary p-5 text-primary-foreground md:p-6">
        <div className="flex flex-col gap-2">
          <p className="text-sm font-semibold opacity-90">Siapa yang bayar ke kasir?</p>
          <div className="flex gap-1.5" role="radiogroup" aria-label="Pembayar">
            {PEOPLE.map((p) => (
              <button
                key={p.id}
                type="button"
                role="radio"
                aria-checked={payer === p.id}
                onClick={() => setPayer(p.id)}
                className={cn(
                  "relative h-10 rounded-full px-4 text-sm font-semibold transition-colors",
                  payer === p.id ? "text-primary" : "text-primary-foreground/85 hover:text-primary-foreground",
                )}
              >
                {payer === p.id && (
                  <motion.span layoutId="landing-payer" transition={SPRING_SNAPPY} className="absolute inset-0 rounded-full bg-primary-foreground" />
                )}
                <span className="relative">{p.name}</span>
              </button>
            ))}
          </div>
        </div>
        <ul className="flex flex-col gap-2">
          {result.shares.map((s) => (
            <li key={s.memberId} className="flex items-baseline justify-between gap-3 text-[0.9375rem]">
              <span>{nameOf(s.memberId)}</span>
              <MoneyChange value={s.amount} signed={false} tone="neutral" className="font-bold" />
            </li>
          ))}
        </ul>
        <div className="mt-auto flex flex-col gap-2 rounded-2xl bg-primary-foreground/12 p-4">
          <p className="text-sm font-semibold">Transfer setelahnya</p>
          <AnimatePresence initial={false} mode="popLayout">
            {result.transfers.length === 0 ? (
              <motion.p key="none" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="text-sm opacity-90">
                Tidak ada — semua sudah impas.
              </motion.p>
            ) : (
              result.transfers.map((t) => (
                <motion.p
                  key={`${t.fromMember}-${t.toMember}`}
                  layout
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0, transition: { duration: DURATION.base, ease: EASE_OUT } }}
                  exit={{ opacity: 0, transition: { duration: DURATION.fast } }}
                  className="money text-[0.9375rem]"
                >
                  {nameOf(t.fromMember)} → {nameOf(t.toMember)} <strong>{formatRupiah(t.amount)}</strong>
                </motion.p>
              ))
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

function AmountField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="flex h-10 items-center gap-1 rounded-lg bg-raised px-2.5 focus-within:ring-2 focus-within:ring-ring">
      <span className="text-xs font-semibold text-muted-foreground">Rp</span>
      <input
        aria-label={label}
        inputMode="numeric"
        className="money w-full min-w-0 bg-transparent text-right text-sm font-semibold outline-none"
        value={value ? groupThousands(Number(value)) : ""}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 9))}
      />
    </label>
  );
}

function Row({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-baseline justify-between">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="money">{formatRupiah(value)}</dd>
    </div>
  );
}

function ToggleRow({ label, checked, onChange, value }: { label: string; checked: boolean; onChange: (v: boolean) => void; value: number }) {
  return (
    <div className="flex items-center justify-between">
      <dt>
        <label className="flex cursor-pointer items-center gap-2 text-muted-foreground">
          <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="size-4 accent-[var(--primary)]" />
          {label}
        </label>
      </dt>
      <dd className="money">{formatRupiah(value)}</dd>
    </div>
  );
}

