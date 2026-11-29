"use client";

import { cn } from "cn";
import { ArrowDownLeftIcon, ArrowUpRightIcon, CheckIcon } from "lucide-react";
import { motion } from "motion/react";
import type { Balances } from "@tally/core";
import { MemberAvatar } from "@/components/members/member-avatar";
import { MoneyChange } from "@/components/money/money";
import { Badge } from "@/components/ui/badge";
import type { Member } from "@/hooks/use-group";
import { SPRING_LAYOUT } from "@/lib/motion";

const BALANCE_STATUS = {
  positive: { label: "Akan menerima", icon: ArrowDownLeftIcon },
  negative: { label: "Perlu membayar", icon: ArrowUpRightIcon },
  neutral: { label: "Impas", icon: CheckIcon },
} as const;

/** Label saldo per anggota, dengan batang divergen untuk membandingkan saldo aktif. */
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
  const rows = members.toSorted((a, b) => (positions[b.id] ?? 0) - (positions[a.id] ?? 0) || a.order - b.order);

  return (
    <ul className="divide-y divide-rule" aria-label="Saldo tiap anggota">
      {rows.map((m) => {
        const value = positions[m.id] ?? 0;
        const ratio = Math.abs(value) / max;
        const status = value > 0 ? "positive" : value < 0 ? "negative" : "neutral";
        const { label, icon: Icon } = BALANCE_STATUS[status];

        return (
          <motion.li
            layout="position"
            transition={SPRING_LAYOUT}
            key={m.id}
            className="flex flex-wrap items-center gap-x-3 gap-y-2.5 py-3"
          >
            <div className="flex min-w-0 flex-[1_1_7rem] items-center gap-2.5">
              <MemberAvatar member={m} size="sm" />
              <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
                <span className="text-sm font-semibold wrap-anywhere">{m.displayName}</span>
                {m.id === meId && <Badge variant="neutral" className="h-5 bg-brand-soft px-1.5 text-brand-ink">Kamu</Badge>}
              </div>
            </div>
            <div className="ml-auto flex max-w-full flex-col items-end gap-0.5 text-right">
              <Badge variant={status} className="h-5 px-1.5">
                <Icon aria-hidden />
                {label}
              </Badge>
              <MoneyChange value={value} showDelta={false} className="text-base leading-tight font-bold" />
            </div>
            {value !== 0 && (
              <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-muted" aria-hidden>
                <motion.div
                  className={cn(
                    "absolute inset-y-0 w-1/2 rounded-full",
                    value < 0 ? "left-0 origin-right bg-negative" : "left-1/2 origin-left bg-positive",
                  )}
                  initial={false}
                  animate={{ scaleX: ratio }}
                  transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                />
                <span className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-muted-foreground/60" />
              </div>
            )}
          </motion.li>
        );
      })}
    </ul>
  );
}
