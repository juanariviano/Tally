"use client";

import { collection, limit, orderBy, query, where, type Timestamp } from "firebase/firestore";
import { useState } from "react";
import type { RoundDoc, SettlementDoc, TransactionDoc } from "@tally/core";
import { getFirebase } from "@/lib/firebase/client";
import { useAuth } from "./use-auth";
import { useCollection } from "./use-firestore";

export type Transaction = TransactionDoc<Timestamp> & { id: string };

/**
 * Transaksi grup, terbaru dulu, dengan "Muat lagi" (limit naik bertahap).
 * `by: "occurred"` mengurutkan menurut tanggal kejadian (untuk judul per hari);
 * `by: "created"` menurut waktu dicatat (untuk "Baru dicatat" di ringkasan).
 * Biaya: maksimal `count` dokumen per listener.
 */
export function useTransactions(groupId: string, pageSize = 30, by: "occurred" | "created" = "occurred") {
  const { user } = useAuth();
  const [count, setCount] = useState(pageSize);
  const { db } = getFirebase();
  const base = collection(db, "groups", groupId, "transactions");
  const q =
    by === "occurred"
      ? query(base, where("deleted", "==", false), orderBy("occurredAt", "desc"), orderBy("createdAt", "desc"), limit(count))
      : query(base, where("deleted", "==", false), orderBy("createdAt", "desc"), limit(count));
  const state = useCollection<TransactionDoc<Timestamp>>(q, user ? `${groupId}:tx:${by}:${count}` : null, `${groupId}:tx:${by}`);
  return {
    ...state,
    hasMore: (state.data?.length ?? 0) >= count,
    loadMore: () => setCount((c) => c + pageSize),
  };
}

/** Transfer yang sudah lunas (riwayat), terbaru dulu. */
export function usePaidSettlements(groupId: string, max = 30) {
  const { user } = useAuth();
  const { db } = getFirebase();
  const q = query(
    collection(db, "groups", groupId, "settlements"),
    where("status", "==", "paid"),
    orderBy("createdAt", "desc"),
    limit(max),
  );
  return useCollection<SettlementDoc<Timestamp>>(q, user ? `${groupId}:paid:${max}` : null);
}

export function useRounds(groupId: string, max = 10) {
  const { user } = useAuth();
  const { db } = getFirebase();
  const q = query(collection(db, "groups", groupId, "rounds"), orderBy("createdAt", "desc"), limit(max));
  return useCollection<RoundDoc<Timestamp>>(q, user ? `${groupId}:rounds:${max}` : null);
}
