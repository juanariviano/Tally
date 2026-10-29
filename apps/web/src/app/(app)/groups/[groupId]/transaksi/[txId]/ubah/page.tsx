"use client";

import { doc, type Timestamp } from "firebase/firestore";
import { useParams } from "next/navigation";
import { isTransactionLocked, type TransactionDoc } from "@tally/core";
import { EmptyState } from "@/components/feedback/states";
import { PageHeader } from "@/components/layout/page-header";
import { PageTransition } from "@/components/layout/page-transition";
import { TransactionForm } from "@/components/transactions/transaction-form";
import { useDocument } from "@/hooks/use-firestore";
import { useGroup } from "@/hooks/use-group";
import { getFirebase } from "@/lib/firebase/client";

export default function EditTransactionPage() {
  const { txId } = useParams<{ txId: string }>();
  const { groupId, group, me, isAdmin, summary } = useGroup();
  const { db } = getFirebase();
  const tx = useDocument<TransactionDoc<Timestamp>>(doc(db, "groups", groupId, "transactions", txId), `${groupId}:tx:${txId}`);
  const back = { href: `/groups/${groupId}/transaksi/${txId}`, label: "Detail transaksi" };

  let blocked: string | null = null;
  if (tx.data && summary) {
    if (tx.data.deleted) blocked = "Transaksi ini sudah dihapus.";
    else if (group?.status === "closed") blocked = "Grup sudah ditutup.";
    else if (isTransactionLocked(tx.data.seq, summary)) blocked = "Transaksi ini sudah masuk putaran settle up sehingga tidak bisa diubah.";
    else if (tx.data.createdByMember !== me?.id && !isAdmin) blocked = "Hanya pembuat transaksi atau admin yang bisa mengubahnya.";
  }

  return (
    <PageTransition>
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-5 lg:max-w-none">
        <PageHeader title="Ubah pengeluaran" back={back} />
        {tx.data === null ? (
          <EmptyState title="Transaksi tidak ditemukan" />
        ) : !tx.data || !summary ? (
          <span className="block h-96 animate-pulse rounded-card bg-muted" />
        ) : blocked ? (
          <EmptyState title="Tidak bisa diubah">{blocked}</EmptyState>
        ) : (
          <TransactionForm transaction={tx.data} />
        )}
      </div>
    </PageTransition>
  );
}
