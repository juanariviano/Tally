"use client";

import { AnimatePresence, motion } from "motion/react";
import { useId, useMemo, useState } from "react";
import {
  computeBalances,
  formatRupiah,
  groupThousands,
  settleBalances,
} from "@tally/core";
import { MemberAvatar } from "@/components/members/member-avatar";
import { MoneyChange } from "@/components/money/money";
import { DURATION, EASE_OUT } from "@/lib/motion";
import { calculateLunchReceipt, people, sharedDish } from "./receipt-example";

export function LiveReceipt() {
  const [amounts, setAmounts] = useState<Record<string, string>>(() =>
    Object.fromEntries(people.map((person) => [person.id, String(person.price)])),
  );
  const [sharedPrice, setSharedPrice] = useState(String(sharedDish.price));
  const [service, setService] = useState(true);
  const [tax, setTax] = useState(true);
  const [payer, setPayer] = useState("juan");
  const payerIndicator = useId();

  const result = useMemo(() => {
    const orders = people.map((person) => ({ id: person.id, price: Number(amounts[person.id] || 0) }));
    const receipt = calculateLunchReceipt(orders, Number(sharedPrice || 0), service, tax);
    if (receipt.total === 0) return { ...receipt, transfers: [] };
    const balances = computeBalances([{ payers: [{ memberId: payer, amount: receipt.total }], splits: receipt.shares }]);
    return { ...receipt, transfers: settleBalances(balances, orders.map((order) => order.id)) };
  }, [amounts, sharedPrice, service, tax, payer]);

  const nameOf = (id: string) => people.find((p) => p.id === id)?.name ?? id;

  return (
    <div className="grid gap-4 md:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]" data-ui>
      {/* Struk: benda nyata dari dunia patungan. */}
      <div className="rounded-card border bg-card p-4 text-card-foreground sm:p-7">
        <h3 className="font-heading text-3xl leading-tight">Makan siang bertiga</h3>
        <p className="text-xs text-muted-foreground">Pesanan masing-masing dan satu lauk bersama.</p>
        <ul className="mt-4 flex flex-col gap-2.5">
          {people.map((p) => (
            <li key={p.id} className="grid grid-cols-[auto_minmax(0,1fr)_minmax(6.75rem,26%)] items-center gap-3">
              <MemberAvatar member={{ displayName: p.name, order: p.order }} size="sm" />
              <span className="min-w-0">
                <span className="block text-sm font-medium">{p.item}</span>
                <span className="block text-xs text-muted-foreground">{p.name}</span>
              </span>
              <AmountField
                label={`Harga pesanan ${p.name}`}
                value={amounts[p.id] ?? ""}
                onChange={(v) => setAmounts((a) => ({ ...a, [p.id]: v }))}
              />
            </li>
          ))}
          <li className="grid grid-cols-[auto_minmax(0,1fr)_minmax(6.75rem,26%)] items-center gap-3">
            <span className="flex size-8 items-center justify-center rounded-full bg-muted text-xs font-bold text-muted-foreground">3</span>
            <span className="text-sm font-medium">{sharedDish.name}</span>
            <AmountField label={`Harga ${sharedDish.name}`} value={sharedPrice} onChange={setSharedPrice} />
          </li>
        </ul>
        <dl className="mt-5 flex flex-col gap-1.5 rounded-2xl bg-raised px-4 py-3 text-sm">
          <Row label="Subtotal" value={result.subtotal} />
          <ToggleRow label="Service 5%" checked={service} onChange={setService} value={result.serviceFee} />
          <ToggleRow label="PB1 10%" checked={tax} onChange={setTax} value={result.taxFee} />
          <div className="mt-1 flex items-baseline justify-between text-base font-bold">
            <dt>Total</dt>
            <dd><MoneyChange value={result.total} signed={false} tone="neutral" showDelta={false} /></dd>
          </div>
        </dl>
      </div>

      {/* Hasil: bagian tiap orang + siapa transfer ke siapa. */}
      <div className="flex flex-col gap-5 rounded-card bg-brand-soft p-5 text-brand-ink sm:p-7">
        <fieldset>
          <legend className="text-sm font-semibold">Siapa yang bayar ke kasir?</legend>
          <div className="mt-2 flex flex-wrap gap-1">
            {people.map((person) => (
              <label
                key={person.id}
                className="relative isolate inline-flex min-h-11 items-center gap-2 rounded-full px-3 text-sm font-semibold hover:bg-card/60"
              >
                {payer === person.id && (
                  <motion.span
                    aria-hidden
                    layoutId={payerIndicator}
                    transition={{ duration: DURATION.base, ease: EASE_OUT }}
                    className="pointer-events-none absolute inset-0 -z-1 rounded-full bg-card"
                  />
                )}
                <input
                  type="radio"
                  name="pembayar-contoh"
                  value={person.id}
                  checked={payer === person.id}
                  onChange={() => setPayer(person.id)}
                  className="size-4 accent-[var(--primary)]"
                />
                {person.name}
              </label>
            ))}
          </div>
        </fieldset>
        <h3 className="font-heading text-3xl leading-none">Bagian tiap orang</h3>
        <ul className="flex flex-col gap-2">
          {result.shares.map((s) => (
            <li key={s.memberId} className="flex items-baseline justify-between gap-3 text-[0.9375rem]">
              <span>{nameOf(s.memberId)}</span>
              <MoneyChange value={s.amount} signed={false} tone="neutral" className="font-bold" />
            </li>
          ))}
        </ul>
        <div className="mt-auto flex flex-col gap-2 rounded-xl border border-brand-ink/20 p-4">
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
    <label className="flex min-h-11 items-center gap-1 rounded-lg border border-input bg-card px-2 focus-within:border-ring">
      <span className="text-xs font-semibold text-muted-foreground">Rp</span>
      <input
        aria-label={label}
        inputMode="numeric"
        className="money min-h-10 w-full min-w-0 rounded-sm bg-transparent text-right text-base font-semibold focus-visible:outline-2 focus-visible:outline-ring"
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
        <label className="flex min-h-11 cursor-pointer items-center gap-2 text-muted-foreground">
          <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="size-4 accent-[var(--primary)]" />
          {label}
        </label>
      </dt>
      <dd className="money">{formatRupiah(value)}</dd>
    </div>
  );
}

