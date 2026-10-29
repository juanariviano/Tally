"use client";

import { ArrowLeftRightIcon, PlusIcon, UserPlusIcon } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { formatRupiah, settleBalances } from "@tally/core";
import { EmptyState } from "@/components/feedback/states";
import { Panel } from "@/components/layout/page-header";
import { PageTransition } from "@/components/layout/page-transition";
import { BalanceBars } from "@/components/money/balance-bars";
import { MoneyChange } from "@/components/money/money";
import { MarkPaidSheet } from "@/components/settle/mark-paid-sheet";
import { isParty, TransferRow } from "@/components/settle/transfer-row";
import { TransactionRow } from "@/components/transactions/transaction-row";
import { Button } from "@/components/ui/button";
import { useGroup, type Settlement } from "@/hooks/use-group";
import { useOutbox } from "@/hooks/use-outbox";
import { useTransactions } from "@/hooks/use-transactions";
import { listItem } from "@/lib/motion";

export default function GroupOverviewPage() {
  const { groupId, group, members, membersById, me, isAdmin, positions, pending, summary } = useGroup();
  const recent = useTransactions(groupId, 5, "created");
  const { items: outboxItems } = useOutbox();
  const [paying, setPaying] = useState<{ settlement: Settlement; mode: "claim" | "receive" } | null>(null);

  const myPosition = me ? (positions[me.id] ?? 0) : 0;
  const open = group?.status === "open";
  const queued = outboxItems.filter((i) => i.groupId === groupId);

  // Temuan utama untukku: transfer pending yang melibatkanku, atau pratinjau settle up.
  const finding = useMemo(() => {
    if (!me) return null;
    const mine = pending.filter((s) => isParty(s, me.id));
    const biggest = (list: Settlement[]) => list.sort((a, b) => b.amount - a.amount)[0];
    const name = (id: string) => membersById.get(id)?.displayName ?? "Anggota";
    // Urutan: yang butuh tindakanku dulu (konfirmasi, lalu bayar), baru yang menunggu orang lain.
    const toConfirm = biggest(mine.filter((s) => s.toMember === me.id && s.status === "claimed"));
    const toPay = biggest(mine.filter((s) => s.fromMember === me.id && s.status === "pending"));
    const awaiting = biggest(mine.filter((s) => s.fromMember === me.id && s.status === "claimed"));
    const owed = biggest(mine.filter((s) => s.toMember === me.id && s.status === "pending"));
    if (toConfirm) return `${name(toConfirm.fromMember)} bilang sudah transfer ${formatRupiah(toConfirm.amount)} — cek lalu konfirmasi di Settle up.`;
    if (toPay) return `Transfer ${formatRupiah(toPay.amount)} ke ${name(toPay.toMember)}, lalu tekan Lunasi.`;
    if (awaiting) return `Menunggu ${name(awaiting.toMember)} mengonfirmasi transfer ${formatRupiah(awaiting.amount)} darimu.`;
    if (owed) return `${name(owed.fromMember)} masih perlu transfer ${formatRupiah(owed.amount)} ke kamu.`;
    if (myPosition !== 0 && summary) {
      try {
        const preview = settleBalances(summary.balances, members.map((m) => m.id)).filter((t) => isParty(t, me.id));
        if (preview.length > 0) {
          const t = preview[0]!;
          return t.fromMember === me.id
            ? `Bila di-settle sekarang, kamu transfer ${formatRupiah(t.amount)} ke ${name(t.toMember)}.`
            : `Bila di-settle sekarang, ${name(t.fromMember)} transfer ${formatRupiah(t.amount)} ke kamu.`;
        }
      } catch {
        return null;
      }
    }
    return null;
  }, [me, pending, membersById, myPosition, summary, members]);

  const headline =
    myPosition > 0 ? "Kamu akan menerima" : myPosition < 0 ? "Kamu perlu membayar" : "Kamu sudah impas";

  const payingFrom = paying ? membersById.get(paying.settlement.fromMember) : undefined;
  const payingTo = paying ? membersById.get(paying.settlement.toMember) : undefined;
  const meId = me?.id ?? null;
  const actsAsRecipient = (s: Settlement) => s.toMember === meId || (isAdmin && !membersById.get(s.toMember)?.uid);

  return (
    <PageTransition>
      <h1 className="sr-only">Ringkasan {group?.name}</h1>
      <div className="grid grid-cols-1 gap-5 md:grid-cols-12 md:items-start md:gap-6">
        {/* Kolom kiri: jawaban utama (posisiku) dan elemen khas (saldo semua anggota). */}
        <div className="flex min-w-0 flex-col gap-5 md:col-span-7 md:gap-6">
          {/* Jawaban utama: posisiku. Angka terbesar di layar. */}
          <section className="flex flex-col gap-5 rounded-card border bg-card p-5 md:p-6" aria-labelledby="posisi">
            <div className="flex flex-col gap-1.5">
              <p id="posisi" className="text-sm font-medium text-muted-foreground">
                {headline}
              </p>
              <MoneyChange
                value={Math.abs(myPosition)}
                signed={false}
                tone={myPosition > 0 ? "positive" : myPosition < 0 ? "negative" : "neutral"}
                className="text-[2.125rem] leading-none font-bold tracking-[-0.03em]"
              />
              {finding && <p className="mt-2 text-[0.9375rem] text-pretty">{finding}</p>}
            </div>
            <div className="flex flex-wrap gap-2">
              {open && (
                <Button asChild>
                  <Link href={`/groups/${groupId}/transaksi/baru`} transitionTypes={["nav-forward"]}>
                    <PlusIcon /> Tambah pengeluaran
                  </Link>
                </Button>
              )}
              <Button asChild variant="secondary">
                <Link href={`/groups/${groupId}/settle`} transitionTypes={["nav-tab"]}>
                  <ArrowLeftRightIcon /> Lihat transfer
                </Link>
              </Button>
            </div>
          </section>

          {/* Elemen khas: posisi semua anggota dari garis nol. */}
          <Panel title="Saldo grup">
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

        {/* Kolom kanan: yang butuh tindakan, lalu catatan terbaru. Kartu setinggi isinya. */}
        <div className="flex min-w-0 flex-col gap-5 md:col-span-5 md:gap-6">
          {/* Transfer yang menunggu: butuh tindakan. */}
          <Panel
            title={`Belum lunas${pending.length ? ` · ${pending.length}` : ""}`}
            action={
              pending.length > 4 ? (
                <Link href={`/groups/${groupId}/settle`} transitionTypes={["nav-tab"]} className="text-sm font-semibold text-primary">
                  Lihat semua
                </Link>
              ) : undefined
            }
          >
            {pending.length === 0 ? (
              <p className="text-sm text-muted-foreground">Tidak ada transfer yang menunggu. Saldo putaran berjalan bisa di-settle kapan saja.</p>
            ) : (
              <ul className="-my-3 divide-y divide-rule">
                <AnimatePresence initial={false}>
                  {pending.slice(0, 4).map((s) => (
                    <motion.li key={s.id} layout variants={listItem} initial="initial" animate="animate" exit="exit">
                      <TransferRow
                        from={membersById.get(s.fromMember)}
                        to={membersById.get(s.toMember)}
                        amount={s.amount}
                        meId={me?.id ?? null}
                        meta={s.status === "claimed" ? "Menunggu konfirmasi penerima" : `Putaran ${s.roundNumber}`}
                        actions={
                          s.status === "claimed" ? (
                            actsAsRecipient(s) ? (
                              <Button size="sm" asChild>
                                <Link href={`/groups/${groupId}/settle`} transitionTypes={["nav-tab"]}>
                                  Konfirmasi
                                </Link>
                              </Button>
                            ) : undefined
                          ) : s.fromMember === meId ? (
                            <Button size="sm" variant="secondary" onClick={() => setPaying({ settlement: s, mode: "claim" })}>
                              Lunasi
                            </Button>
                          ) : actsAsRecipient(s) ? (
                            <Button size="sm" variant="secondary" onClick={() => setPaying({ settlement: s, mode: "receive" })}>
                              Tandai diterima
                            </Button>
                          ) : undefined
                        }
                      />
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>
            )}
          </Panel>

          <Panel
            title="Baru dicatat"
            action={
              <Link href={`/groups/${groupId}/transaksi`} transitionTypes={["nav-tab"]} className="text-sm font-semibold text-primary">
                Lihat semua
              </Link>
            }
          >
            {recent.loading && !recent.data ? (
              <div className="flex flex-col gap-3">
                {[0, 1, 2].map((i) => (
                  <span key={i} className="block h-14 animate-pulse rounded-xl bg-muted" />
                ))}
              </div>
            ) : (recent.data?.length ?? 0) === 0 && queued.length === 0 ? (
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
            ) : (
              <ul className="flex flex-col">
                <AnimatePresence initial={false}>
                  {queued.map((item) => (
                    <motion.li key={item.id} layout variants={listItem} initial="initial" animate="animate" exit="exit">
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
                    </motion.li>
                  ))}
                  {recent.data
                    ?.filter((tx) => !queued.some((q) => q.id === tx.id))
                    .map((tx) => (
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
            )}
          </Panel>
        </div>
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
