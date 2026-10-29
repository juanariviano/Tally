"use client";

import { cn } from "cn";
import { ArrowRightIcon } from "lucide-react";
import type { ReactNode } from "react";
import { MemberAvatar } from "@/components/members/member-avatar";
import { Money } from "@/components/money/money";
import type { Member } from "@/hooks/use-group";

/** "Budi → Juan  Rp450.000" — satu transfer, dengan slot aksi di kanan. */
export function TransferRow({
  from,
  to,
  amount,
  meId,
  meta,
  actions,
  className,
}: {
  from: Member | undefined;
  to: Member | undefined;
  amount: number;
  meId: string | null;
  meta?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  const name = (m: Member | undefined) => (m ? (m.id === meId ? "Kamu" : m.displayName) : "Anggota");
  return (
    <div className={cn("flex flex-col gap-3 py-3", className)}>
      <div className="flex items-center gap-3">
        <span className="flex shrink-0 items-center">
          {from && <MemberAvatar member={from} size="sm" />}
          <ArrowRightIcon className="mx-1 size-3.5 text-muted-foreground" aria-hidden />
          {to && <MemberAvatar member={to} size="sm" />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[0.9375rem] font-semibold">
            {name(from)} <span className="font-normal text-muted-foreground">ke</span> {name(to)}
          </span>
          {meta && <span className="line-clamp-2 text-[0.8125rem] text-muted-foreground">{meta}</span>}
        </span>
        <Money value={amount} className="shrink-0 text-[0.9375rem] font-semibold" />
      </div>
      {actions && <div className="flex flex-wrap justify-end gap-2">{actions}</div>}
    </div>
  );
}

export function isParty(settlement: { fromMember: string; toMember: string }, meId: string | null) {
  return meId !== null && (settlement.fromMember === meId || settlement.toMember === meId);
}
