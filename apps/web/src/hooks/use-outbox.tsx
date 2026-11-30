"use client";

import { createContext, use, useCallback, useEffect, useMemo, useSyncExternalStore, type ReactNode } from "react";
import type { AddTransactionInput } from "@tally/core";
import { call } from "@/lib/firebase/callable";
import { getFirebase } from "@/lib/firebase/client";
import { flushOutbox, outbox, type OutboxItem } from "@/lib/outbox";
import { useAuth } from "./use-auth";
import { useOnline } from "./use-online";

export type SubmitResult =
  | { status: "saved"; transactionId: string }
  | { status: "queued" }
  | { status: "failed"; error: string };

interface OutboxState {
  /** Antrean milik akun yang sedang masuk. */
  items: OutboxItem[];
  submitTransaction: (input: AddTransactionInput) => Promise<SubmitResult>;
  retry: () => void;
  discard: (id: string) => void;
}

const OutboxContext = createContext<OutboxState | null>(null);

export function OutboxProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const uid = user?.uid ?? null;
  const online = useOnline();
  const all = useSyncExternalStore(outbox.subscribe, outbox.getSnapshot, outbox.getServerSnapshot);
  const items = useMemo(() => all.filter((item) => item.uid === uid), [all, uid]);

  const flush = useCallback(() => {
    if (!uid) return Promise.resolve();
    return flushOutbox(uid, (input) => {
      if (getFirebase().auth.currentUser?.uid !== uid) throw new Error("Sesi akun berubah.");
      return call("addTransaction", input);
    });
  }, [uid]);

  // Kirim saat kembali online, saat tab terlihat lagi, dan berkala selama ada antrean.
  useEffect(() => {
    if (online) void flush();
  }, [online, flush]);

  useEffect(() => {
    if (!uid || items.length === 0) return;
    const onVisible = () => {
      if (document.visibilityState === "visible" && navigator.onLine) void flush();
    };
    document.addEventListener("visibilitychange", onVisible);
    const timer = window.setInterval(() => navigator.onLine && void flush(), 20_000);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.clearInterval(timer);
    };
  }, [uid, items.length, flush]);

  const submitTransaction = useCallback(
    async (input: AddTransactionInput): Promise<SubmitResult> => {
      if (!uid) return { status: "failed", error: "Kamu perlu masuk dulu." };
      outbox.add({
        id: input.clientRequestId,
        uid,
        groupId: input.groupId,
        input,
        createdAt: Date.now(),
        attempts: 0,
        status: "pending",
      });
      if (navigator.onLine) await flush();
      const after = outbox.get(input.clientRequestId);
      if (!after) return { status: "saved", transactionId: input.clientRequestId };
      if (after.status === "failed") {
        // Form masih terbuka dengan data yang sama → tampilkan error di form, bukan di antrean.
        outbox.remove(after.id);
        return { status: "failed", error: after.error ?? "Gagal menyimpan." };
      }
      return { status: "queued" };
    },
    [uid, flush],
  );

  const retry = useCallback(() => {
    items.filter((item) => item.status === "failed").forEach((item) => outbox.update(item.id, { status: "pending" }));
    void flush();
  }, [items, flush]);

  const value = useMemo(
    () => ({ items, submitTransaction, retry, discard: outbox.remove }),
    [items, submitTransaction, retry],
  );
  return <OutboxContext value={value}>{children}</OutboxContext>;
}

export function useOutbox(): OutboxState {
  const context = use(OutboxContext);
  if (!context) throw new Error("useOutbox harus dipakai di dalam <OutboxProvider>.");
  return context;
}
