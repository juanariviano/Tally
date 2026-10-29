"use client";

import { cn } from "cn";
import { CloudOffIcon } from "lucide-react";
import Link from "next/link";
import type { Allocation, SplitSpec } from "@tally/core";
import { MemberAvatar } from "@/components/members/member-avatar";
import { Money } from "@/components/money/money";
import { Badge } from "@/components/ui/badge";
import type { Member } from "@/hooks/use-group";
import { formatShortDate } from "@/lib/dates";
import { describePayers, describeSplit } from "./describe";

export interface RowTransaction {
  id: string;
  title: string;
  total: number;
  payers: Allocation[];
  splits: Allocation[];
  split: SplitSpec;
  occurredAt: string;
  seq?: number;
}

/**
 * Satu baris transaksi: siapa bayar (avatar), judul + cara bagi, total (rata kanan,
 * angka tabular) dan bagianmu. `pending` = masih di antrean offline.
 */
export function TransactionRow({
  tx,
  groupId,
  membersById,
  memberCount,
  meId,
  pending,
  showDate,
}: {
  tx: RowTransaction;
  groupId: string;
  membersById: Map<string, Member>;
  memberCount: number;
  meId: string | null;
  pending?: "waiting" | "failed";
  showDate?: boolean;
}) {
  const firstPayer = membersById.get(tx.payers[0]?.memberId ?? "");
  const myShare = meId ? (tx.splits.find((s) => s.memberId === meId)?.amount ?? 0) : 0;
  const content = (
    <>
      {firstPayer ? <MemberAvatar member={firstPayer} size="md" /> : <span className="size-10 rounded-full bg-muted" />}
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate text-[0.9375rem] font-semibold">{tx.title}</span>
        <span className="truncate text-[0.8125rem] text-muted-foreground">
          {describePayers(tx.payers, membersById, meId)} bayar · {describeSplit(tx.split, memberCount, membersById)}
          {showDate && ` · ${formatShortDate(tx.occurredAt)}`}
        </span>
        {pending && (
          <span className="mt-1 flex gap-1.5">
            {pending === "waiting" && (
              <Badge variant="warning">
                <CloudOffIcon /> Menunggu sinyal
              </Badge>
            )}
            {pending === "failed" && <Badge variant="negative">Gagal disimpan</Badge>}
          </span>
        )}
      </span>
      <span className="flex shrink-0 flex-col items-end gap-0.5">
        <Money value={tx.total} className="text-[0.9375rem] font-semibold" />
        {myShare > 0 && (
          <span className="text-[0.8125rem] text-muted-foreground">
            bagianmu <Money value={myShare} />
          </span>
        )}
      </span>
    </>
  );

  const className = cn(
    "flex min-h-16 items-center gap-3 rounded-2xl px-2 py-2.5 -mx-2",
    pending && "opacity-70",
  );

  if (pending) return <div className={className}>{content}</div>;
  return (
    <Link
      href={`/groups/${groupId}/transaksi/${tx.id}`}
      transitionTypes={["nav-forward"]}
      className={cn(className, "transition-colors hover:bg-accent/60 focus-visible:bg-accent/60")}
    >
      {content}
    </Link>
  );
}
