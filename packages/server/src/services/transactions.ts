/**
 * Use case transaksi pengeluaran. Setiap penulisan transaksi DAN pembaruan dokumen
 * `summary/balances` terjadi di dalam SATU transaksi Firestore, jadi saldo agregat tidak
 * pernah tertinggal dari data transaksinya (invarian 8).
 *
 * Langkah addTransaction di dalam runTransaction:
 *   1. baca: dokumen transaksi (idempotensi), grup, semua anggota, summary
 *   2. periksa: anggota grup (policies), grup masih open
 *   3. hitung: buildTransaction (validasi payer & split, ID anggota harus milik grup ini),
 *      applyTransactionAdded (saldo baru + seq) — semuanya dari @tally/core
 *   4. tulis: dokumen transaksi + summary
 *
 * Biaya: addTransaction ≈ 3 + N anggota baca, 2 tulis. update/delete ≈ 3 + N baca, 3 tulis.
 */
import { ApiError } from "../lib/errors";
import { Timestamp } from "firebase-admin/firestore";
import {
  applyTransactionAdded,
  applyTransactionDeleted,
  applyTransactionUpdated,
  buildTransaction,
  type TransactionDoc,
  type TransactionHistoryDoc,
  type addTransactionInputSchema,
  type deleteTransactionInputSchema,
  type updateTransactionInputSchema,
} from "@tally/core";
import type { z } from "zod";
import { db } from "../lib/admin";
import { historyCol, summaryRef, transactionsCol } from "../lib/refs";
import { todayInJakarta } from "../lib/time";
import { assertCanEditTransaction, assertGroupOpen, assertMember, type Actor } from "../policies";
import { readGroupContext, readSummary, summaryDoc } from "./context";

function snapshotOf(tx: TransactionDoc<Timestamp>): TransactionHistoryDoc<Timestamp>["before"] {
  return {
    title: tx.title,
    total: tx.total,
    payers: tx.payers,
    splits: tx.splits,
    split: tx.split,
    category: tx.category,
    occurredAt: tx.occurredAt,
    note: tx.note,
  };
}

export async function addTransaction(actor: Actor, input: z.output<typeof addTransactionInputSchema>) {
  const { groupId } = input;
  // ID dokumen = clientRequestId → kirim ulang permintaan yang sama tidak menggandakan transaksi.
  const txRef = transactionsCol(groupId).doc(input.clientRequestId);

  return db().runTransaction(async (t) => {
    const ctx = await readGroupContext(t, groupId);
    const [txSnap, summary] = await Promise.all([t.get(txRef), readSummary(t, groupId)]);
    const me = assertMember(ctx.members, actor.uid);

    if (txSnap.exists) {
      const existing = txSnap.data() as TransactionDoc<Timestamp>;
      if (existing.createdBy !== actor.uid) throw new ApiError("already-exists", "ID permintaan sudah dipakai.");
      return { transactionId: txRef.id, seq: existing.seq, duplicate: true };
    }
    assertGroupOpen(ctx.group);

    // Nilai uang dihitung ulang di server; ID anggota asing (grup lain) ditolak di sini.
    const built = buildTransaction({ total: input.total, payers: input.payers, split: input.split }, ctx.memberOrder);
    const next = applyTransactionAdded(summary, built);

    const now = Timestamp.now();
    const doc: TransactionDoc<Timestamp> = {
      title: input.title,
      total: built.total,
      payers: built.payers,
      splits: built.splits,
      split: input.split,
      seq: next.seq,
      category: input.category,
      occurredAt: input.occurredAt ?? todayInJakarta(),
      note: input.note ? input.note : null,
      createdBy: actor.uid,
      createdByMember: me.id,
      createdAt: now,
      updatedAt: now,
      updatedBy: actor.uid,
      version: 1,
      deleted: false,
      deletedAt: null,
      deletedBy: null,
    };
    t.create(txRef, doc);
    t.set(summaryRef(groupId), summaryDoc(next.summary, now));
    return { transactionId: txRef.id, seq: next.seq, duplicate: false };
  });
}

export async function updateTransaction(actor: Actor, input: z.output<typeof updateTransactionInputSchema>) {
  const { groupId } = input;
  const txRef = transactionsCol(groupId).doc(input.transactionId);

  return db().runTransaction(async (t) => {
    const ctx = await readGroupContext(t, groupId);
    const [txSnap, summary] = await Promise.all([t.get(txRef), readSummary(t, groupId)]);
    const me = assertMember(ctx.members, actor.uid);
    assertGroupOpen(ctx.group);

    const before = txSnap.data() as TransactionDoc<Timestamp> | undefined;
    if (!before || before.deleted) throw new ApiError("not-found", "Transaksi tidak ditemukan.");
    assertCanEditTransaction(before, me);
    if (before.version !== input.expectedVersion) {
      throw new ApiError(
        "failed-precondition",
        "Transaksi ini baru saja diubah orang lain. Muat ulang lalu coba lagi.",
        { reason: "version_conflict" },
      );
    }

    const built = buildTransaction({ total: input.total, payers: input.payers, split: input.split }, ctx.memberOrder);
    // Melempar transaction_locked bila transaksi sudah masuk putaran settle up.
    const nextSummary = applyTransactionUpdated(summary, before, built, before.seq);

    const now = Timestamp.now();
    const patch: Partial<TransactionDoc<Timestamp>> = {
      title: input.title,
      total: built.total,
      payers: built.payers,
      splits: built.splits,
      split: input.split,
      category: input.category,
      occurredAt: input.occurredAt ?? before.occurredAt,
      note: input.note ? input.note : null,
      updatedAt: now,
      updatedBy: actor.uid,
      version: before.version + 1,
    };
    const history: TransactionHistoryDoc<Timestamp> = {
      action: "update",
      byUid: actor.uid,
      byMember: me.id,
      at: now,
      reason: null,
      before: snapshotOf(before),
    };
    t.update(txRef, patch);
    t.set(summaryRef(groupId), summaryDoc(nextSummary, now));
    t.create(historyCol(groupId, txRef.id).doc(), history);
    return { transactionId: txRef.id, version: before.version + 1 };
  });
}

export async function deleteTransaction(actor: Actor, input: z.output<typeof deleteTransactionInputSchema>) {
  const { groupId } = input;
  const txRef = transactionsCol(groupId).doc(input.transactionId);

  return db().runTransaction(async (t) => {
    const ctx = await readGroupContext(t, groupId);
    const [txSnap, summary] = await Promise.all([t.get(txRef), readSummary(t, groupId)]);
    const me = assertMember(ctx.members, actor.uid);
    assertGroupOpen(ctx.group);

    const tx = txSnap.data() as TransactionDoc<Timestamp> | undefined;
    if (!tx) throw new ApiError("not-found", "Transaksi tidak ditemukan.");
    if (tx.deleted) return { ok: true as const, alreadyDeleted: true };
    assertCanEditTransaction(tx, me);

    const nextSummary = applyTransactionDeleted(summary, tx, tx.seq);
    const now = Timestamp.now();
    const history: TransactionHistoryDoc<Timestamp> = {
      action: "delete",
      byUid: actor.uid,
      byMember: me.id,
      at: now,
      reason: input.reason ? input.reason : null,
      before: snapshotOf(tx),
    };
    // Soft delete: dokumen tetap ada untuk riwayat, tetapi tidak dihitung di saldo.
    t.update(txRef, { deleted: true, deletedAt: now, deletedBy: actor.uid, updatedAt: now, version: tx.version + 1 });
    t.set(summaryRef(groupId), summaryDoc(nextSummary, now));
    t.create(historyCol(groupId, txRef.id).doc(), history);
    return { ok: true as const, alreadyDeleted: false };
  });
}
