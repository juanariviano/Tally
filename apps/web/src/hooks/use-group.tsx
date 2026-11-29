"use client";

/**
 * Konteks satu grup: listener realtime untuk dokumen grup, anggota, ringkasan saldo, dan
 * transfer yang belum lunas. Dipasang sekali di layout grup, dipakai semua halaman grup.
 *
 * Perkiraan pembacaan saat membuka grup: 1 (grup) + N (anggota, maks 50) + 1 (summary)
 * + P (transfer pending) — ditambah 1 get() oleh security rules per listener subkoleksi.
 * Saldo TIDAK dihitung dari semua transaksi; cukup 1 dokumen summary (CLAUDE.md §6).
 */
import { collection, doc, limit, orderBy, query, where, type Timestamp } from "firebase/firestore";
import { useParams } from "next/navigation";
import { createContext, use, useMemo, type ReactNode } from "react";
import {
  isTransferParty,
  netPositions,
  type Balances,
  type GroupDoc,
  type MemberDoc,
  type SettlementDoc,
  type SummaryDoc,
} from "@tally/core";
import { getFirebase } from "@/lib/firebase/client";
import { useAuth } from "./use-auth";
import { useCollection, useDocument, type WithId } from "./use-firestore";

export type Group = WithId<GroupDoc<Timestamp>>;
export type Member = WithId<MemberDoc<Timestamp>>;
export type Summary = WithId<SummaryDoc<Timestamp>>;
export type Settlement = WithId<SettlementDoc<Timestamp>>;

interface GroupContextValue {
  groupId: string;
  group: Group | null | undefined;
  members: Member[];
  membersById: Map<string, Member>;
  memberOrder: string[];
  me: Member | null;
  isAdmin: boolean;
  summary: Summary | null | undefined;
  /** Semua transfer belum lunas bagi admin, transfer sendiri bagi anggota lain. */
  pending: Settlement[];
  /** Posisi bersih: saldo putaran berjalan + transfer yang belum lunas. */
  positions: Balances;
  loading: boolean;
  /** Grup tidak ada atau pengguna bukan anggota (rules menolak baca). */
  denied: boolean;
}

const GroupContext = createContext<GroupContextValue | null>(null);

export function GroupProvider({ children }: { children: ReactNode }) {
  const { groupId } = useParams<{ groupId: string }>();
  const { user } = useAuth();
  const { db } = getFirebase();
  const key = user ? `${groupId}:${user.uid}` : null;

  const group = useDocument<GroupDoc<Timestamp>>(doc(db, "groups", groupId), key);
  const members = useCollection<MemberDoc<Timestamp>>(
    query(collection(db, "groups", groupId, "members"), orderBy("order")),
    key && `${key}:members`,
  );
  const summary = useDocument<SummaryDoc<Timestamp>>(doc(db, "groups", groupId, "summary", "balances"), key && `${key}:summary`);
  const pendingLimit = Math.max(100, group.data?.pendingCount ?? 0);
  const pending = useCollection<SettlementDoc<Timestamp>>(
    // "Belum lunas" = belum dibayar ATAU menunggu konfirmasi penerima (aturan produk 2).
    query(collection(db, "groups", groupId, "settlements"), where("status", "in", ["pending", "claimed"]), limit(pendingLimit)),
    key && `${key}:pending:${pendingLimit}`,
  );

  const value = useMemo<GroupContextValue>(() => {
    const memberList = members.data ?? [];
    const groupPending = pending.data ?? [];
    const me = memberList.find((m) => m.uid === user?.uid) ?? null;
    const isAdmin = me?.role === "admin";
    const visiblePending = isAdmin ? groupPending : groupPending.filter((transfer) => isTransferParty(transfer, me?.id ?? null));
    return {
      groupId,
      group: group.data,
      members: memberList,
      membersById: new Map(memberList.map((m) => [m.id, m])),
      memberOrder: memberList.map((m) => m.id),
      me,
      isAdmin,
      summary: summary.data,
      pending: visiblePending.toSorted((a, b) => b.amount - a.amount),
      positions: netPositions(summary.data?.balances ?? {}, groupPending),
      // Tunggu SEMUA listener mengirim data pertama, supaya angka posisi tidak "lompat"
      // dari 0 ke nilai sebenarnya (yang akan terlihat seperti perubahan saldo palsu).
      loading: group.loading || members.loading || summary.loading || pending.loading,
      denied: group.error?.code === "permission-denied" || group.data === null,
    };
  }, [groupId, group, members, summary, pending, user?.uid]);

  return <GroupContext value={value}>{children}</GroupContext>;
}

export function useGroup(): GroupContextValue {
  const context = use(GroupContext);
  if (!context) throw new Error("useGroup harus dipakai di dalam <GroupProvider>.");
  return context;
}
