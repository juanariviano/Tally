"use client";

import { PlusIcon } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useMemo } from "react";
import { EmptyState, ErrorBlock } from "@/components/feedback/states";
import { PageHeader } from "@/components/layout/page-header";
import { PageTransition } from "@/components/layout/page-transition";
import { TransactionRow } from "@/components/transactions/transaction-row";
import { Button } from "@/components/ui/button";
import { useGroup } from "@/hooks/use-group";
import { useOutbox } from "@/hooks/use-outbox";
import { useTransactions, type Transaction } from "@/hooks/use-transactions";
import { formatDayHeading } from "@/lib/dates";
import { listItem } from "@/lib/motion";

export default function TransactionsPage() {
  const { groupId, group, members, membersById, me } = useGroup();
  const txs = useTransactions(groupId, 30, "occurred");
  const { items } = useOutbox();
  const queued = items.filter((i) => i.groupId === groupId);
  const open = group?.status === "open";

  // Kelompokkan per tanggal kejadian (urutan dari query: occurredAt desc, createdAt desc).
  const days = useMemo(() => {
    const groups: { day: string; rows: Transaction[] }[] = [];
    for (const tx of txs.data ?? []) {
      if (queued.some((q) => q.id === tx.id)) continue;
      const last = groups.at(-1);
      if (last?.day === tx.occurredAt) last.rows.push(tx);
      else groups.push({ day: tx.occurredAt, rows: [tx] });
    }
    return groups;
  }, [txs.data, queued]);

  return (
    <PageTransition>
      <div className="flex flex-col gap-6">
        <PageHeader
          title="Transaksi"
          subtitle="Semua pengeluaran grup, dikelompokkan per tanggal kejadian."
          actions={
            open && (
              <Button asChild className="hidden md:inline-flex">
                <Link href={`/groups/${groupId}/transaksi/baru`} transitionTypes={["nav-forward"]}>
                  <PlusIcon /> Tambah
                </Link>
              </Button>
            )
          }
        />

        {queued.length > 0 && (
          <section className="rounded-card border border-warning-line bg-card px-5 py-3" aria-label="Menunggu dikirim">
            <ul>
              {queued.map((item) => (
                <li key={item.id}>
                  <TransactionRow
                    tx={{
                      id: item.id,
                      title: item.input.title,
                      total: item.input.total,
                      payers: item.input.payers,
                      splits: [],
                      split: item.input.split,
                      occurredAt: item.input.occurredAt ?? "",
                    }}
                    groupId={groupId}
                    membersById={membersById}
                    memberCount={members.length}
                    meId={me?.id ?? null}
                    pending={item.status === "failed" ? "failed" : "waiting"}
                  />
                </li>
              ))}
            </ul>
          </section>
        )}

        {txs.error ? (
          <ErrorBlock message="Gagal memuat transaksi." onRetry={() => location.reload()} />
        ) : txs.loading && !txs.data ? (
          <div className="flex flex-col gap-3">
            {[0, 1, 2, 3].map((i) => (
              <span key={i} className="block h-16 animate-pulse rounded-xl bg-muted" />
            ))}
          </div>
        ) : days.length === 0 && queued.length === 0 ? (
          <EmptyState
            title="Belum ada pengeluaran"
            action={
              open ? (
                <Button asChild size="sm">
                  <Link href={`/groups/${groupId}/transaksi/baru`} transitionTypes={["nav-forward"]}>
                    <PlusIcon /> Catat pengeluaran
                  </Link>
                </Button>
              ) : undefined
            }
          >
            Setiap pengeluaran bersama dicatat di sini, lengkap dengan siapa bayar dan bagian tiap orang.
          </EmptyState>
        ) : (
          <div className="flex flex-col gap-6">
            {days.map(({ day, rows }) => (
              <section key={day} className="flex flex-col gap-1" aria-label={formatDayHeading(day)}>
                <h2 className="text-sm font-semibold text-muted-foreground">{formatDayHeading(day)}</h2>
                <ul className="flex flex-col rounded-card border bg-card px-5 py-2">
                  <AnimatePresence initial={false}>
                    {rows.map((tx) => (
                      <motion.li key={tx.id} layout variants={listItem} initial="initial" animate="animate" exit="exit">
                        <TransactionRow
                          tx={tx}
                          groupId={groupId}
                          membersById={membersById}
                          memberCount={members.length}
                          meId={me?.id ?? null}
                        />
                      </motion.li>
                    ))}
                  </AnimatePresence>
                </ul>
              </section>
            ))}
            {txs.hasMore && (
              <Button variant="outline" className="self-center" onClick={txs.loadMore}>
                Muat lagi
              </Button>
            )}
          </div>
        )}
      </div>
    </PageTransition>
  );
}
