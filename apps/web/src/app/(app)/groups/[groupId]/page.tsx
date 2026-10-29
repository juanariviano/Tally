"use client";

import { PlusIcon, UserPlusIcon } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useState } from "react";
import { EmptyState } from "@/components/feedback/states";
import { Panel } from "@/components/layout/page-header";
import { PageTransition } from "@/components/layout/page-transition";
import { BalanceBars } from "@/components/money/balance-bars";
import { Money, MoneyChange } from "@/components/money/money";
import { MarkPaidSheet } from "@/components/settle/mark-paid-sheet";
import { NextTransferCard } from "@/components/settle/next-transfer-card";
import { TransactionRow, type RowTransaction } from "@/components/transactions/transaction-row";
import { TransactionTable, type TableTransaction } from "@/components/transactions/transaction-table";
import { Button } from "@/components/ui/button";
import { useGroup, type Settlement } from "@/hooks/use-group";
import { useOutbox } from "@/hooks/use-outbox";
import { useTransactions } from "@/hooks/use-transactions";
import { listItem } from "@/lib/motion";

export default function GroupOverviewPage() {
  const { groupId, group, members, membersById, me, positions, pending, summary } = useGroup();
  const recent = useTransactions(groupId, 5, "created");
  const { items: outboxItems } = useOutbox();
  const [paying, setPaying] = useState<{ settlement: Settlement; mode: "claim" | "receive" } | null>(null);

  const myPosition = me ? (positions[me.id] ?? 0) : 0;
  const open = group?.status === "open";
  const queued = outboxItems.filter((i) => i.groupId === groupId);

  const headline =
    myPosition > 0 ? "Kamu akan menerima" : myPosition < 0 ? "Kamu perlu membayar" : "Kamu sudah impas";
  const positionNote =
    myPosition > 0
      ? "Total yang akan kamu terima"
      : myPosition < 0
        ? "Total yang perlu kamu transfer"
        : "Tidak ada utang atau piutang";
  const pendingTotal = pending.reduce((sum, s) => sum + s.amount, 0);
  const claimedCount = pending.filter((s) => s.status === "claimed").length;
  const unclaimed = members.filter((m) => m.uid === null).length;

  // Transaksi di antrean offline tampil lebih dulu, lalu yang sudah tersimpan di server.
  const queuedRows: TableTransaction[] = queued.map((item) => ({
    id: item.id,
    title: item.input.title,
    total: item.input.total,
    payers: item.input.payers,
    splits: [],
    split: item.input.split,
    occurredAt: item.input.occurredAt ?? "",
    pending: item.status === "failed" ? "failed" : "waiting",
  }));
  const savedRows: RowTransaction[] = (recent.data ?? []).filter((tx) => !queued.some((q) => q.id === tx.id));
  const hasRows = queuedRows.length + savedRows.length > 0;

  const payingFrom = paying ? membersById.get(paying.settlement.fromMember) : undefined;
  const payingTo = paying ? membersById.get(paying.settlement.toMember) : undefined;

  return (
    <PageTransition>
      <div className="flex flex-col gap-4">
        <header className="sr-only lg:not-sr-only lg:flex lg:flex-col lg:gap-1">
          <h1 className="text-[1.625rem] leading-tight font-bold tracking-[-0.03em]">{group?.name}</h1>
          {group && (
            <p className="text-sm text-muted-foreground">
              {members.length} anggota ·{" "}
              {group.roundCount > 0 ? `sudah ${group.roundCount} kali settle up` : "belum pernah settle up"}
            </p>
          )}
        </header>

        {/* Angka utama: posisiku (terbesar di ponsel), lalu yang belum lunas dan anggota. */}
        <section aria-labelledby="posisi" className="grid grid-cols-2 gap-px overflow-hidden rounded-card border bg-border lg:grid-cols-3">
          <div className="col-span-2 flex flex-col gap-1.5 bg-card p-4.5 lg:col-span-1 lg:p-5">
            <p id="posisi" className="text-sm font-semibold text-muted-foreground">
              {headline}
            </p>
            <MoneyChange
              value={Math.abs(myPosition)}
              signed={false}
              tone={myPosition > 0 ? "positive" : myPosition < 0 ? "negative" : "neutral"}
              className="text-[2.5rem] leading-none font-bold tracking-[-0.04em] lg:text-[1.75rem] lg:tracking-[-0.03em]"
            />
            <p className="text-[0.8125rem] text-muted-foreground">{positionNote}</p>
          </div>
          <Link
            href={`/groups/${groupId}/settle`}
            transitionTypes={["nav-tab"]}
            className="flex flex-col gap-1 bg-card p-4.5 transition-colors hover:bg-raised lg:gap-1.5 lg:p-5"
          >
            <span className="text-xs font-semibold text-muted-foreground lg:text-sm">Belum lunas</span>
            <Money value={pendingTotal} className="text-base font-bold lg:text-[1.75rem] lg:leading-none lg:tracking-[-0.03em]" />
            <span className="text-xs text-muted-foreground lg:text-[0.8125rem]">
              {pending.length} transfer
              {claimedCount > 0 && ` · ${claimedCount} menunggu konfirmasi`}
            </span>
          </Link>
          <Link
            href={`/groups/${groupId}/anggota`}
            transitionTypes={["nav-tab"]}
            className="flex flex-col gap-1 bg-card p-4.5 transition-colors hover:bg-raised lg:gap-1.5 lg:p-5"
          >
            <span className="text-xs font-semibold text-muted-foreground lg:text-sm">Anggota</span>
            <span className="money text-base font-bold lg:text-[1.75rem] lg:leading-none lg:tracking-[-0.03em]">{members.length} orang</span>
            <span className="text-xs text-muted-foreground lg:text-[0.8125rem]">
              {unclaimed > 0 ? `${unclaimed} belum bergabung` : "Semua sudah bergabung"}
            </span>
          </Link>
        </section>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] lg:items-start">
          {/* Ponsel: langkah berikutnya dulu. Desktop: saldo di kiri, langkah berikutnya di kanan. */}
          <div className="lg:order-2">
            <NextTransferCard
              groupId={groupId}
              me={me}
              pending={pending}
              membersById={membersById}
              members={members}
              balances={summary?.balances}
              myPosition={myPosition}
              onPay={(settlement) => setPaying({ settlement, mode: "claim" })}
              onReceive={(settlement) => setPaying({ settlement, mode: "receive" })}
            />
          </div>

          <Panel
            title="Saldo grup"
            className="lg:order-1"
            action={
              members.length > 1 && (
                <span aria-hidden className="text-xs font-semibold text-muted-foreground">
                  ← perlu membayar · akan menerima →
                </span>
              )
            }
            bodyClassName="pt-1.5 pb-3"
          >
            {members.length <= 1 ? (
              <EmptyState
                title="Baru kamu sendiri di sini"
                action={
                  <Button asChild variant="secondary" size="sm">
                    <Link href={`/groups/${groupId}/anggota`} transitionTypes={["nav-tab"]}>
                      <UserPlusIcon /> Undang teman
                    </Link>
                  </Button>
                }
              >
                Undang teman lewat tautan — mereka cukup mengisi nama, tanpa wajib daftar akun.
              </EmptyState>
            ) : (
              <BalanceBars members={members} positions={positions} meId={me?.id ?? null} />
            )}
          </Panel>
        </div>

        <section aria-labelledby="baru-dicatat" className="overflow-hidden rounded-card border bg-card">
          <div className="flex items-center justify-between gap-3 border-b px-4.5 py-3.5 lg:px-5">
            <h2 id="baru-dicatat" className="text-[0.9375rem] font-bold">
              Baru dicatat
            </h2>
            <Link href={`/groups/${groupId}/transaksi`} transitionTypes={["nav-tab"]} className="text-sm font-bold text-primary">
              Lihat semua
            </Link>
          </div>
          {recent.loading && !recent.data ? (
            <div className="flex flex-col gap-3 p-4.5">
              {[0, 1, 2].map((i) => (
                <span key={i} className="block h-12 animate-pulse rounded-xl bg-muted" />
              ))}
            </div>
          ) : !hasRows ? (
            <div className="p-4.5">
              <EmptyState
                title="Belum ada pengeluaran"
                action={
                  open ? (
                    <Button asChild size="sm">
                      <Link href={`/groups/${groupId}/transaksi/baru`} transitionTypes={["nav-forward"]}>
                        <PlusIcon /> Catat yang pertama
                      </Link>
                    </Button>
                  ) : undefined
                }
              >
                Catat siapa bayar, berapa, dan dibagi ke siapa. Tally yang menghitung sisanya.
              </EmptyState>
            </div>
          ) : (
            <>
              <ul className="flex flex-col px-4.5 py-1.5 lg:hidden">
                <AnimatePresence initial={false}>
                  {queuedRows.map(({ pending: state, ...tx }) => (
                    <motion.li key={tx.id} layout variants={listItem} initial="initial" animate="animate" exit="exit">
                      <TransactionRow
                        tx={tx}
                        groupId={groupId}
                        membersById={membersById}
                        memberCount={members.length}
                        meId={me?.id ?? null}
                        pending={state}
                      />
                    </motion.li>
                  ))}
                  {savedRows.map((tx) => (
                    <motion.li key={tx.id} layout variants={listItem} initial="initial" animate="animate" exit="exit">
                      <TransactionRow
                        tx={tx}
                        groupId={groupId}
                        membersById={membersById}
                        memberCount={members.length}
                        meId={me?.id ?? null}
                        showDate
                      />
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>
              <div className="hidden lg:block">
                <TransactionTable
                  rows={[...queuedRows, ...savedRows]}
                  groupId={groupId}
                  membersById={membersById}
                  memberCount={members.length}
                  meId={me?.id ?? null}
                />
              </div>
            </>
          )}
        </section>
      </div>

      {paying && (
        <MarkPaidSheet
          key={paying.settlement.id}
          groupId={groupId}
          settlement={paying.settlement}
          mode={paying.mode}
          from={payingFrom}
          to={payingTo}
          meId={me?.id ?? null}
          open={paying !== null}
          onOpenChange={(value) => !value && setPaying(null)}
        />
      )}
    </PageTransition>
  );
}
