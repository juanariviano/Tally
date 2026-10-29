"use client";

import { EmptyState } from "@/components/feedback/states";
import { PageHeader } from "@/components/layout/page-header";
import { PageTransition } from "@/components/layout/page-transition";
import { TransactionForm } from "@/components/transactions/transaction-form";
import { useGroup } from "@/hooks/use-group";

export default function NewTransactionPage() {
  const { groupId, group, members, me } = useGroup();

  return (
    <PageTransition>
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-5 lg:max-w-none">
        <title>Catat pengeluaran · Tally</title>
        <PageHeader title="Catat pengeluaran" back={{ href: `/groups/${groupId}`, label: "Ringkasan" }} />
        {group?.status === "closed" ? (
          <EmptyState title="Grup sudah ditutup">Transaksi baru tidak bisa ditambahkan ke grup yang sudah ditutup.</EmptyState>
        ) : members.length === 0 || !me ? (
          <span className="block h-96 animate-pulse rounded-card bg-muted" />
        ) : (
          <TransactionForm />
        )}
      </div>
    </PageTransition>
  );
}
