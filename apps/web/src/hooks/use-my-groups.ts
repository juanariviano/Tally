"use client";

import { collection, limit, orderBy, query, where, type Timestamp } from "firebase/firestore";
import type { GroupDoc } from "@tally/core";
import { getFirebase } from "@/lib/firebase/client";
import { useAuth } from "./use-auth";
import { useCollection } from "./use-firestore";

/**
 * "Grup saya": query array-contains uid sendiri — persis bentuk yang diizinkan rules.
 * Biaya: maksimal 50 dokumen grup.
 */
export function useMyGroups() {
  const { user } = useAuth();
  const { db } = getFirebase();
  const q = user
    ? query(
        collection(db, "groups"),
        where("memberUids", "array-contains", user.uid),
        orderBy("createdAt", "desc"),
        limit(50),
      )
    : null;
  return useCollection<GroupDoc<Timestamp>>(q, user ? `my-groups:${user.uid}` : null);
}
