"use client";

/**
 * Antrean "kirim nanti" untuk transaksi baru (dipakai sambil makan, sinyal tidak stabil).
 *
 * Alur:
 *   1. Form menyimpan permintaan ke antrean. Di perangkat tepercaya, antrean bertahan saat tab ditutup.
 *   2. Antrean dikirim ke callable `addTransaction` satu per satu.
 *   3. Gagal karena jaringan → tetap di antrean, dicoba lagi saat online.
 *      Gagal karena validasi/izin → ditandai gagal dan ditampilkan ke pengguna.
 *
 * Aman dikirim ulang: ID permintaan (clientRequestId) dipakai server sebagai ID dokumen,
 * jadi bila respons pertama hilang di jalan, kiriman kedua tidak menggandakan transaksi.
 */
import type { AddTransactionInput } from "@tally/core";
import { toCallError } from "./firebase/callable";
import { isTrustedDevice } from "./trusted-device";

export interface OutboxItem {
  id: string;
  /** Akun pemilik antrean; antrean akun lain tidak pernah dikirim. */
  uid: string;
  groupId: string;
  input: AddTransactionInput;
  createdAt: number;
  attempts: number;
  status: "pending" | "sending" | "failed";
  error?: string;
}

const STORAGE_KEY = "tally-outbox-v1";
const EMPTY: OutboxItem[] = [];
let cache: OutboxItem[] | null = null;
const listeners = new Set<() => void>();

function read(): OutboxItem[] {
  if (cache) return cache;
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]") as OutboxItem[];
    // Item yang "sedang dikirim" saat tab ditutup dikembalikan ke antrean.
    cache = parsed.map((item) => (item.status === "sending" ? { ...item, status: "pending" } : item));
  } catch {
    cache = [];
  }
  return cache;
}

function write(items: OutboxItem[]) {
  cache = items;
  try {
    if (isTrustedDevice()) {
      if (items.length > 0) localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
      else localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // Penyimpanan penuh/tidak tersedia: antrean tetap hidup di memori untuk sesi ini.
  }
  listeners.forEach((listener) => listener());
}

export const outbox = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    const trusted = isTrustedDevice();
    if (!trusted) {
      // Migrasikan antrean lama ke memori sebelum menghapus salinannya dari disk.
      read();
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch {
        // Mode privat dapat memblokir localStorage.
      }
    }
    const onStorage = (event: StorageEvent) => {
      if (trusted && event.key === STORAGE_KEY) {
        cache = null;
        listener();
      }
    };
    window.addEventListener("storage", onStorage);
    return () => {
      listeners.delete(listener);
      window.removeEventListener("storage", onStorage);
    };
  },
  getSnapshot: () => read(),
  getServerSnapshot: () => EMPTY,
  get: (id: string) => read().find((item) => item.id === id),
  add(item: OutboxItem) {
    if (read().some((existing) => existing.id === item.id)) return;
    write([...read(), item]);
  },
  update(id: string, patch: Partial<OutboxItem>) {
    write(read().map((item) => (item.id === id ? { ...item, ...patch } : item)));
  },
  remove(id: string) {
    write(read().filter((item) => item.id !== id));
  },
  removeForUser(uid: string) {
    write(read().filter((item) => item.uid !== uid));
  },
};

let inflight: Promise<void> | null = null;

/** Kirim semua item milik `uid` secara berurutan. Berhenti di kegagalan jaringan pertama. */
export function flushOutbox(uid: string, send: (input: AddTransactionInput) => Promise<unknown>): Promise<void> {
  if (inflight) return inflight;
  const run = async () => {
    for (;;) {
      const next = read().find((item) => item.uid === uid && item.status === "pending");
      if (!next) return;
      outbox.update(next.id, { status: "sending" });
      try {
        await send(next.input);
        outbox.remove(next.id);
      } catch (error) {
        const err = toCallError(error);
        // Error asli (bukan pesan ramah) ke console, agar penyebab "menunggu sinyal" bisa dilacak.
        console.warn("[Tally] Gagal mengirim transaksi dari antrean", { id: next.id, attempts: next.attempts + 1, error });
        if (err.retryable) {
          outbox.update(next.id, { status: "pending", attempts: next.attempts + 1, error: err.message });
          return;
        }
        outbox.update(next.id, { status: "failed", error: err.message });
      }
    }
  };
  // Reset lewat .finally (microtask), BUKAN try/finally di dalam fungsi async: saat antrean kosong,
  // fungsi async selesai secara sinkron, sehingga try/finally me-reset `inflight` SEBELUM promise-nya
  // disimpan — `inflight` lalu tertinggal berisi promise yang sudah selesai dan antrean tidak pernah
  // dikirim lagi (bug "menunggu sinyal" padahal online).
  inflight = run().finally(() => {
    inflight = null;
  });
  return inflight;
}
