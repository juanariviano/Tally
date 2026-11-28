"use client";

import { collection, doc, limit, orderBy, query, type Timestamp } from "firebase/firestore";
import { HistoryIcon, LockIcon, PencilIcon, Trash2Icon } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { formatRupiah, isTransactionLocked, type TransactionDoc, type TransactionHistoryDoc } from "@tally/core";
import { EmptyState } from "@/components/feedback/states";
import { PageHeader, Panel } from "@/components/layout/page-header";
import { PageTransition } from "@/components/layout/page-transition";
import { MemberAvatar } from "@/components/members/member-avatar";
import { Money } from "@/components/money/money";
import { categoryLabel, describeSplit } from "@/components/transactions/describe";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useCollection, useDocument } from "@/hooks/use-firestore";
import { useGroup } from "@/hooks/use-group";
import { formatDateTime, formatDayHeading } from "@/lib/dates";
import { call, toCallError } from "@/lib/firebase/callable";
import { getFirebase } from "@/lib/firebase/client";

export default function TransactionDetailPage() {
  const { txId } = useParams<{ txId: string }>();
  const router = useRouter();
  const { groupId, group, members, membersById, me, isAdmin, summary } = useGroup();
  const { db } = getFirebase();
  const tx = useDocument<TransactionDoc<Timestamp>>(doc(db, "groups", groupId, "transactions", txId), `${groupId}:tx:${txId}`);
  const history = useCollection<TransactionHistoryDoc<Timestamp>>(
    query(collection(db, "groups", groupId, "transactions", txId, "history"), orderBy("at", "desc"), limit(20)),
    `${groupId}:tx:${txId}:history`,
  );
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [reason, setReason] = useState("");

  const data = tx.data;
  if (data === null) {
    return (
      <PageTransition>
        <EmptyState title="Transaksi tidak ditemukan">Mungkin sudah dihapus permanen.</EmptyState>
      </PageTransition>
    );
  }
  if (!data || !summary) return <span className="block h-96 animate-pulse rounded-card bg-muted" />;

  const locked = isTransactionLocked(data.seq, summary);
  const canEdit = !data.deleted && !locked && group?.status === "open" && (data.createdByMember === me?.id || isAdmin);
  const name = (id: string) => (id === me?.id ? "Kamu" : (membersById.get(id)?.displayName ?? "Anggota"));

  async function remove() {
    try {
      await call("deleteTransaction", { groupId, transactionId: txId, ...(reason.trim() ? { reason: reason.trim() } : {}) });
      toast.success("Transaksi dihapus");
      router.push(`/groups/${groupId}/transaksi`, { transitionTypes: ["nav-back"] });
    } catch (error) {
      toast.error(toCallError(error).message);
    }
  }

  return (
    <PageTransition>
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-5">
        <title>{`${data.title} · Tally`}</title>
        <PageHeader
          title={data.title}
          subtitle={`${formatDayHeading(data.occurredAt)} · ${categoryLabel(data.category)}`}
          back={{ href: `/groups/${groupId}/transaksi`, label: "Transaksi" }}
          actions={
            canEdit ? (
              <>
                <Button asChild variant="secondary" size="sm">
                  <Link href={`/groups/${groupId}/transaksi/${txId}/ubah`} transitionTypes={["nav-forward"]}>
                    <PencilIcon /> Ubah
                  </Link>
                </Button>
                <Button variant="destructive" size="sm" onClick={() => setConfirmDelete(true)}>
                  <Trash2Icon /> Hapus
                </Button>
              </>
            ) : undefined
          }
        />

        <section className="flex flex-col gap-4 rounded-card border bg-card p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <Money value={data.total} className="text-[2rem] leading-none font-bold tracking-[-0.03em]" />
            <div className="flex gap-1.5">
              {data.deleted && <Badge variant="negative">Dihapus</Badge>}
              {locked && !data.deleted && (
                <Badge variant="neutral">
                  <LockIcon /> Sudah di-settle
                </Badge>
              )}
            </div>
          </div>
          <p className="text-[0.9375rem] text-muted-foreground">
            {describeSplit(data.split, members.length, membersById)} · dicatat {name(data.createdByMember)}{" "}
            {formatDateTime(data.createdAt.toDate())}
          </p>
          {data.note && <p className="rounded-xl bg-raised px-4 py-3 text-[0.9375rem]">{data.note}</p>}
        </section>

        <div className="grid gap-5 md:grid-cols-2">
          <Panel title="Dibayar oleh">
            <ul className="flex flex-col divide-y divide-rule">
              {data.payers.map((p) => {
                const m = membersById.get(p.memberId);
                return (
                  <li key={p.memberId} className="flex items-center gap-3 py-2.5">
                    {m && <MemberAvatar member={m} size="sm" />}
                    <span className="flex-1 truncate">{name(p.memberId)}</span>
                    <Money value={p.amount} className="font-semibold" />
                  </li>
                );
              })}
            </ul>
          </Panel>
          <Panel title="Ditanggung">
            <ul className="flex flex-col divide-y divide-rule">
              {data.splits.map((s) => {
                const m = membersById.get(s.memberId);
                return (
                  <li key={s.memberId} className="flex items-center gap-3 py-2.5">
                    {m && <MemberAvatar member={m} size="sm" />}
                    <span className="flex-1 truncate">{name(s.memberId)}</span>
                    <Money value={s.amount} className="font-semibold" />
                  </li>
                );
              })}
            </ul>
          </Panel>
        </div>

        {data.split.mode === "itemized" && (
          <Panel title="Rincian item">
            <ul className="flex flex-col divide-y divide-rule">
              {data.split.items.map((item, i) => (
                <li key={`${item.name}-${i}`} className="flex items-start gap-3 py-2.5">
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium [overflow-wrap:anywhere]">{item.name}</span>
                    <span className="block text-[0.8125rem] text-muted-foreground [overflow-wrap:anywhere]">
                      {item.memberIds.map(name).join(", ")}
                    </span>
                  </span>
                  <Money value={item.price} className="shrink-0" />
                </li>
              ))}
            </ul>
          </Panel>
        )}

        {(history.data?.length ?? 0) > 0 && (
          <Panel title="Riwayat perubahan">
            <ul className="flex flex-col gap-3">
              {history.data!.map((h) => (
                <li key={h.id} className="flex gap-3 text-sm">
                  <HistoryIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                  <span>
                    <span className="font-semibold">{name(h.byMember)}</span> {h.action === "delete" ? "menghapus" : "mengubah"} ·{" "}
                    {formatDateTime(h.at.toDate())}
                    <span className="block text-muted-foreground">
                      Sebelumnya: {h.before.title} {formatRupiah(h.before.total)}
                      {h.reason ? ` · Alasan: ${h.reason}` : ""}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </Panel>
        )}
      </div>

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus “{data.title}”?</AlertDialogTitle>
            <AlertDialogDescription>
              Saldo semua orang dihitung ulang tanpa transaksi ini. Riwayatnya tetap tercatat.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <Textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Alasan (opsional), mis. tercatat dua kali"
            className="min-h-20 text-base"
            aria-label="Alasan menghapus"
          />
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction onClick={remove} className="bg-destructive text-white hover:bg-destructive/90">
              Hapus transaksi
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </PageTransition>
  );
}
