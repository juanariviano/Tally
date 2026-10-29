"use client";

import { cn } from "cn";
import { CloudOffIcon } from "lucide-react";
import Link from "next/link";
import { MemberAvatar } from "@/components/members/member-avatar";
import { Money } from "@/components/money/money";
import { Badge } from "@/components/ui/badge";
import type { Member } from "@/hooks/use-group";
import { formatShortDate } from "@/lib/dates";
import { describePayers, describeSplit } from "./describe";
import type { RowTransaction } from "./transaction-row";

export interface TableTransaction extends RowTransaction {
  /** Masih di antrean offline (belum dikonfirmasi server). */
  pending?: "waiting" | "failed";
}

/**
 * Daftar transaksi versi desktop (≥ lg): satu baris per transaksi dengan kolom yang bisa
 * dipindai. Isi & bagianmu sama persis dengan TransactionRow di ponsel.
 */
export function TransactionTable({
  rows,
  groupId,
  membersById,
  memberCount,
  meId,
}: {
  rows: TableTransaction[];
  groupId: string;
  membersById: Map<string, Member>;
  memberCount: number;
  meId: string | null;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[46rem] border-collapse text-sm">
        <thead>
          <tr className="bg-raised text-left text-[0.6875rem] font-bold tracking-[0.06em] text-muted-foreground">
            <th scope="col" className="h-9 px-5 font-bold">
              PENGELUARAN
            </th>
            <th scope="col" className="px-4 font-bold">
              DIBAYAR OLEH
            </th>
            <th scope="col" className="px-4 font-bold">
              CARA BAGI
            </th>
            <th scope="col" className="px-4 font-bold">
              TANGGAL
            </th>
            <th scope="col" className="px-4 text-right font-bold">
              TOTAL
            </th>
            <th scope="col" className="px-5 text-right font-bold">
              BAGIANMU
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((tx) => {
            const firstPayer = membersById.get(tx.payers[0]?.memberId ?? "");
            const myShare = meId ? (tx.splits.find((s) => s.memberId === meId)?.amount ?? 0) : 0;
            return (
              <tr key={tx.id} className={cn("border-t border-rule transition-colors hover:bg-raised", tx.pending && "opacity-70")}>
                <td className="h-11 px-5">
                  <span className="flex items-center gap-2">
                    {tx.pending ? (
                      <span className="font-bold">{tx.title}</span>
                    ) : (
                      <Link
                        href={`/groups/${groupId}/transaksi/${tx.id}`}
                        transitionTypes={["nav-forward"]}
                        className="font-bold hover:text-primary"
                      >
                        {tx.title}
                      </Link>
                    )}
                    {tx.pending === "waiting" && (
                      <Badge variant="warning">
                        <CloudOffIcon /> Menunggu sinyal
                      </Badge>
                    )}
                    {tx.pending === "failed" && <Badge variant="negative">Gagal disimpan</Badge>}
                  </span>
                </td>
                <td className="px-4">
                  <span className="flex items-center gap-2">
                    {firstPayer && <MemberAvatar member={firstPayer} size="xs" />}
                    {describePayers(tx.payers, membersById, meId)}
                  </span>
                </td>
                <td className="px-4 text-muted-foreground">{describeSplit(tx.split, memberCount, membersById)}</td>
                <td className="px-4 whitespace-nowrap text-muted-foreground">{tx.occurredAt ? formatShortDate(tx.occurredAt) : "—"}</td>
                <td className="px-4 text-right">
                  <Money value={tx.total} className="font-bold" />
                </td>
                <td className="px-5 text-right text-muted-foreground">{myShare > 0 ? <Money value={myShare} /> : "—"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
