"use client";

import { cn } from "cn";
import { motion } from "motion/react";
import type { Balances } from "@tally/core";
import { MemberAvatar } from "@/components/members/member-avatar";
import { MoneyChange } from "@/components/money/money";
import type { Member } from "@/hooks/use-group";
import { SPRING_LAYOUT } from "@/lib/motion";

/**
 * Elemen khas Tally: posisi setiap anggota sebagai batang dari garis nol di tengah.
 * Ke kanan (hijau) = akan menerima uang, ke kiri (merah) = perlu membayar.
 * Panjang batang = |posisi| ÷ posisi terbesar. Animasi hanya scaleX (compositor).
 */
export function BalanceBars({
  members,
  positions,
  meId,
}: {
  members: Member[];
  positions: Balances;
  meId: string | null;
}) {
  const max = Math.max(1, ...members.map((m) => Math.abs(positions[m.id] ?? 0)));
  const rows = [...members].sort((a, b) => (positions[b.id] ?? 0) - (positions[a.id] ?? 0) || a.order - b.order);

  return (
    <ul className="flex flex-col" aria-label="Posisi tiap anggota">
      {rows.map((m) => {
        const value = positions[m.id] ?? 0;
        const ratio = Math.abs(value) / max;
        return (
          // Ponsel: nama + nominal di atas, batang di bawah. Desktop: satu baris nama | batang | nominal.
          <motion.li
            layout="position"
            transition={SPRING_LAYOUT}
            key={m.id}
            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 border-b border-rule py-2.5 last:border-0 lg:min-h-12 lg:grid-cols-[10rem_minmax(0,1fr)_8.5rem] lg:gap-x-4 lg:py-1.5"
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <MemberAvatar member={m} size="sm" />
              <span className="truncate text-[0.9375rem] font-semibold">{m.displayName}</span>
              {m.id === meId && (
                <span className="inline-flex h-5 shrink-0 items-center rounded-full bg-brand-soft px-1.5 text-[0.6875rem] font-extrabold text-brand-ink">
                  kamu
                </span>
              )}
            </div>
            <div className="text-right text-[0.9375rem] font-bold lg:order-3">
              <MoneyChange value={value} showDelta={false} />
            </div>
            <div className="col-span-2 grid h-2 grid-cols-2 lg:order-2 lg:col-span-1" aria-hidden>
              <div className="flex justify-end overflow-hidden rounded-l-full bg-muted">
                <motion.div
                  className="h-full w-full origin-right rounded-l-full bg-negative"
                  initial={false}
                  animate={{ scaleX: value < 0 ? ratio : 0 }}
                  transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                />
              </div>
              <div className="relative overflow-hidden rounded-r-full bg-muted">
                <span className="absolute inset-y-[-2px] left-0 w-0.5 bg-foreground" />
                <motion.div
                  className={cn("h-full w-full origin-left rounded-r-full bg-positive")}
                  initial={false}
                  animate={{ scaleX: value > 0 ? ratio : 0 }}
                  transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                />
              </div>
            </div>
          </motion.li>
        );
      })}
    </ul>
  );
}
