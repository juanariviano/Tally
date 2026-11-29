/**
 * Settle up & transfer.
 *
 * settleUp menulis O(jumlah anggota) dokumen, berapa pun banyaknya transaksi:
 *   1 putaran + ≤ n−1 settlement + ≤ n−1 notifikasi + grup + summary.
 * Transaksi tidak diubah satu per satu; yang terkunci ditentukan oleh `seq ≤ settledThroughSeq`.
 *
 * pendingCount di dokumen grup diubah di transaksi yang sama dengan status settlement,
 * sehingga closeGroup (yang membaca dokumen grup) terserialisasi dengan semua perubahan ini.
 *
 * Bukti bayar (opsional) disimpan di settlementProofs/{settlementId} di transaksi yang sama
 * dengan perubahan settlement, jadi tidak ada bukti "yatim" atau tanda hasProof tanpa foto.
 *
 * Status transfer (aturan produk 2, keputusan Juan 2026-10-29): yang berutang MENGKLAIM sudah
 * transfer (`claimed`), penerima MENGONFIRMASI (`paid`) atau MENOLAK dengan alasan (`pending`).
 * Penerima juga boleh langsung menandai diterima. Admin mewakili penerima hanya bila penerima belum
 * punya akun. Urutan status dijaga `settlementTransition` (core, property-tested).
 */
import { ApiError } from "../lib/errors";
import { Timestamp } from "firebase-admin/firestore";
import {
  LIMITS,
  applySettleUp,
  applySettlementStatusChange,
  applySettlementsCreated,
  formatRupiah,
  settlementTransition,
  type RoundDoc,
  type SettlementDoc,
  type SettlementProofDoc,
  type attachProofInputSchema,
  type markSettlementPaidInputSchema,
  type rejectSettlementInputSchema,
  type reopenSettlementInputSchema,
  type settlementOnlyInputSchema,
  type settleUpInputSchema,
} from "@tally/core";
import type { z } from "zod";
import { db } from "../lib/admin";
import { decodeImage } from "../lib/images";
import { groupRef, roundsCol, settlementProofRef, settlementsCol, summaryRef } from "../lib/refs";
import { addDays } from "../lib/time";
import {
  assertAdmin,
  assertGroupOpen,
  assertMember,
  assertRecipientActor,
  assertSettlementPartyOrAdmin,
  recipientActor,
  type Actor,
  type Member,
} from "../policies";
import { readGroupContext, readSummary, summaryDoc, type GroupContext } from "./context";
import { notifyQuietly, recordNotification, type Notice } from "./notify";

export async function settleUp(actor: Actor, input: z.output<typeof settleUpInputSchema>) {
  const { groupId } = input;
  const roundRef = roundsCol(groupId).doc(input.clientRequestId); // idempoten

  return db().runTransaction(async (t) => {
    const ctx = await readGroupContext(t, groupId);
    const [roundSnap, summary] = await Promise.all([t.get(roundRef), readSummary(t, groupId)]);
    const me = assertMember(ctx.members, actor.uid);
    assertAdmin(me);

    if (roundSnap.exists) {
      const round = roundSnap.data() as RoundDoc<Timestamp>;
      return { roundId: roundRef.id, transferCount: round.transferCount, duplicate: true };
    }
    assertGroupOpen(ctx.group);
    if (summary.version !== input.expectedSummaryVersion) {
      throw new ApiError(
        "failed-precondition",
        "Ada perubahan transaksi sejak kamu membuka halaman ini. Periksa lagi daftar transfernya.",
        { reason: "summary_changed" },
      );
    }

    // Logika murni dari core: greedy transfer + kunci semua transaksi sampai txSeq saat ini.
    const result = applySettleUp(summary, ctx.memberOrder);
    const counters = applySettlementsCreated(ctx.group, result.transfers.length);

    const now = Timestamp.now();
    const memberById = new Map(ctx.members.map((member) => [member.id, member]));
    const interval = ctx.group.reminderIntervalDays;
    const round: RoundDoc<Timestamp> = {
      number: ctx.group.roundCount + 1,
      createdBy: actor.uid,
      createdByMember: me.id,
      createdAt: now,
      fromSeq: result.fromSeq,
      toSeq: result.toSeq,
      transferCount: result.transfers.length,
      totalAmount: result.transfers.reduce((sum, tr) => sum + tr.amount, 0),
      balances: result.settledBalances,
    };
    t.create(roundRef, round);
    for (const transfer of result.transfers) {
      const recipient = memberById.get(transfer.toMember);
      const settlement: SettlementDoc<Timestamp> = {
        roundId: roundRef.id,
        roundNumber: round.number,
        fromMember: transfer.fromMember,
        toMember: transfer.toMember,
        fromUid: memberById.get(transfer.fromMember)?.uid ?? null,
        toUid: recipient?.uid ?? null,
        amount: transfer.amount,
        status: "pending",
        createdAt: now,
        markedBy: null,
        markedByMember: null,
        markedAt: null,
        confirmedByAdmin: false,
        claimedBy: null,
        claimedByMember: null,
        claimedAt: null,
        rejectedBy: null,
        rejectedByMember: null,
        rejectNote: null,
        rejectedAt: null,
        note: null,
        hasProof: false,
        reopenedBy: null,
        reopenNote: null,
        reopenedAt: null,
        nextReminderAt: interval > 0 ? addDays(now, interval) : null,
        reminderCount: 0,
        lastRemindedAt: null,
      };
      t.create(settlementsCol(groupId).doc(), settlement);
      recordNotification(t, settlement.fromUid, {
        title: `Transfer baru di ${ctx.group.name}`,
        body: `Kamu perlu transfer ${formatRupiah(transfer.amount)} ke ${recipient?.displayName ?? "penerima"}.`,
        path: `/groups/${groupId}/settle`,
      }, now);
    }
    t.update(groupRef(groupId), {
      pendingCount: counters.pendingCount,
      currentRound: roundRef.id,
      roundCount: round.number,
      updatedAt: now,
    });
    t.set(summaryRef(groupId), summaryDoc(result.summary, now));
    return { roundId: roundRef.id, transferCount: result.transfers.length, duplicate: false };
  });
}

type ProofImage = { data: Buffer; mimeType: string };

function proofDoc(proof: ProofImage, actor: Actor, me: Member, now: Timestamp): SettlementProofDoc<Timestamp, Buffer> {
  return { data: proof.data, mimeType: proof.mimeType, size: proof.data.length, uploadedBy: actor.uid, uploadedByMember: me.id, uploadedAt: now };
}

type Settlement = SettlementDoc<Timestamp>;

/** Notifikasi untuk dikirim setelah commit (penerima diberi tahu klaim; yang berutang diberi tahu hasilnya). */
interface PendingNotice {
  uid: string | null;
  notice: Notice;
}

function noticeFor(ctx: GroupContext, settlement: Settlement, settlementId: string, to: "debtor" | "recipient", body: string): PendingNotice {
  const memberId = to === "debtor" ? settlement.fromMember : settlement.toMember;
  return {
    uid: ctx.members.find((m) => m.id === memberId)?.uid ?? null,
    notice: { title: ctx.group.name, body, path: `/groups/${ctx.groupId}/settle`, data: { groupId: ctx.groupId, settlementId } },
  };
}

async function readSettlementTx(t: FirebaseFirestore.Transaction, groupId: string, settlementId: string) {
  const ref = settlementsCol(groupId).doc(settlementId);
  const ctx = await readGroupContext(t, groupId);
  const snap = await t.get(ref);
  const settlement = snap.data() as Settlement | undefined;
  if (!settlement) throw new ApiError("not-found", "Transfer tidak ditemukan.");
  return { ref, ctx, settlement };
}

/**
 * Tombol "Lunasi" (yang berutang) atau "Tandai diterima" (penerima / admin wakil penerima).
 * Yang berutang SELALU mengklaim dulu — walau ia admin yang mewakili penerima — agar verifikasi
 * tetap dua langkah dan tercatat.
 */
export async function markSettlementPaid(actor: Actor, input: z.output<typeof markSettlementPaidInputSchema>) {
  // Diperiksa sebelum transaksi: file yang salah ditolak tanpa membaca Firestore.
  const proof = input.proof ? { data: decodeImage(input.proof, LIMITS.maxProofBytes), mimeType: input.proof.mimeType } : null;

  const outcome = await db().runTransaction(async (t) => {
    const { ref, ctx, settlement } = await readSettlementTx(t, input.groupId, input.settlementId);
    const me = assertMember(ctx.members, actor.uid);
    if (settlement.status === "paid") return { result: { ok: true as const, status: "paid" as const, alreadyPaid: true }, notice: null };

    const isDebtor = me.id === settlement.fromMember;
    const recipient = isDebtor ? null : recipientActor(settlement, me, ctx.members);
    if (!isDebtor && !recipient) {
      throw new ApiError("permission-denied", "Hanya yang berutang atau penerima transfer ini yang bisa menandainya.");
    }
    if (isDebtor && settlement.status === "claimed") {
      return { result: { ok: true as const, status: "claimed" as const, alreadyPaid: false }, notice: null }; // klaim ganda aman
    }

    const next = settlementTransition(settlement.status, isDebtor ? "claim" : "receive");
    const counters = applySettlementStatusChange(ctx.group, settlement.status, next);
    const now = Timestamp.now();
    const patch: Partial<Settlement> = { status: next, note: input.note ? input.note : settlement.note, nextReminderAt: null };
    if (isDebtor) {
      Object.assign(patch, { claimedBy: actor.uid, claimedByMember: me.id, claimedAt: now });
    } else {
      Object.assign(patch, { markedBy: actor.uid, markedByMember: me.id, markedAt: now, confirmedByAdmin: recipient === "admin" });
    }
    if (proof) {
      t.set(settlementProofRef(input.groupId, input.settlementId), proofDoc(proof, actor, me, now));
      patch.hasProof = true;
    }
    t.update(ref, patch);
    if (counters.pendingCount !== ctx.group.pendingCount) {
      t.update(groupRef(input.groupId), { pendingCount: counters.pendingCount, updatedAt: now });
    }
    const amount = formatRupiah(settlement.amount);
    const notice = isDebtor
      ? noticeFor(ctx, settlement, input.settlementId, "recipient", `${me.displayName} bilang sudah transfer ${amount} ke kamu. Cek lalu konfirmasi di Tally.`)
      : noticeFor(ctx, settlement, input.settlementId, "debtor", `${me.displayName} menandai transfer ${amount} darimu sudah diterima. Lunas!`);
    recordNotification(t, notice.uid, notice.notice, now);
    return { result: { ok: true as const, status: next as "claimed" | "paid", alreadyPaid: false }, notice };
  });

  if (outcome.notice) await notifyQuietly(outcome.notice.uid, outcome.notice.notice);
  return outcome.result;
}

/** Penerima (atau admin wakil) membenarkan klaim "sudah transfer" → lunas. */
export async function confirmSettlement(actor: Actor, input: z.output<typeof settlementOnlyInputSchema>) {
  const outcome = await db().runTransaction(async (t) => {
    const { ref, ctx, settlement } = await readSettlementTx(t, input.groupId, input.settlementId);
    const me = assertMember(ctx.members, actor.uid);
    const role = assertRecipientActor(settlement, me, ctx.members);
    if (settlement.status === "paid") return { result: { ok: true as const, alreadyPaid: true }, notice: null };

    const next = settlementTransition(settlement.status, "confirm");
    const counters = applySettlementStatusChange(ctx.group, settlement.status, next);
    const now = Timestamp.now();
    t.update(ref, {
      status: next,
      markedBy: actor.uid,
      markedByMember: me.id,
      markedAt: now,
      confirmedByAdmin: role === "admin",
      nextReminderAt: null,
    });
    t.update(groupRef(input.groupId), { pendingCount: counters.pendingCount, updatedAt: now });
    const who = role === "admin" ? `${me.displayName} (admin)` : me.displayName;
    const notice = noticeFor(ctx, settlement, input.settlementId, "debtor", `${who} mengonfirmasi transfer ${formatRupiah(settlement.amount)} darimu. Lunas!`);
    recordNotification(t, notice.uid, notice.notice, now);
    return { result: { ok: true as const, alreadyPaid: false }, notice };
  });

  if (outcome.notice) await notifyQuietly(outcome.notice.uid, outcome.notice.notice);
  return outcome.result;
}

/** Penerima (atau admin wakil) menolak klaim: kembali belum lunas, alasan wajib, pengingat berjalan lagi. */
export async function rejectSettlement(actor: Actor, input: z.output<typeof rejectSettlementInputSchema>) {
  const notice = await db().runTransaction(async (t) => {
    const { ref, ctx, settlement } = await readSettlementTx(t, input.groupId, input.settlementId);
    const me = assertMember(ctx.members, actor.uid);
    assertRecipientActor(settlement, me, ctx.members);

    const next = settlementTransition(settlement.status, "reject");
    applySettlementStatusChange(ctx.group, settlement.status, next); // memastikan grup masih terbuka
    const now = Timestamp.now();
    const interval = ctx.group.reminderIntervalDays;
    t.update(ref, {
      status: next,
      claimedBy: null,
      claimedByMember: null,
      claimedAt: null,
      rejectedBy: actor.uid,
      rejectedByMember: me.id,
      rejectNote: input.note,
      rejectedAt: now,
      nextReminderAt: interval > 0 ? addDays(now, interval) : null,
    });
    const notice = noticeFor(
      ctx,
      settlement,
      input.settlementId,
      "debtor",
      `${me.displayName} belum menerima transfer ${formatRupiah(settlement.amount)} darimu: "${input.note}". Cek lalu lunasi lagi.`,
    );
    recordNotification(t, notice.uid, notice.notice, now);
    return notice;
  });

  await notifyQuietly(notice.uid, notice.notice);
  return { ok: true as const };
}

export async function reopenSettlement(actor: Actor, input: z.output<typeof reopenSettlementInputSchema>) {
  const notice = await db().runTransaction(async (t) => {
    const { ref, ctx, settlement } = await readSettlementTx(t, input.groupId, input.settlementId);
    const me = assertMember(ctx.members, actor.uid);
    // Hanya penerima (atau admin wakil) yang tahu pasti uangnya sudah masuk atau belum.
    assertRecipientActor(settlement, me, ctx.members);

    const next = settlementTransition(settlement.status, "reopen");
    // Melempar group_closed bila grup sudah ditutup (invarian 7).
    const counters = applySettlementStatusChange(ctx.group, settlement.status, next);
    const now = Timestamp.now();
    const interval = ctx.group.reminderIntervalDays;
    t.update(ref, {
      status: next,
      reopenedBy: actor.uid,
      reopenNote: input.note,
      reopenedAt: now,
      markedBy: null,
      markedByMember: null,
      markedAt: null,
      confirmedByAdmin: false,
      claimedBy: null,
      claimedByMember: null,
      claimedAt: null,
      nextReminderAt: interval > 0 ? addDays(now, interval) : null,
    });
    t.update(groupRef(input.groupId), { pendingCount: counters.pendingCount, updatedAt: now });
    const notice = noticeFor(ctx, settlement, input.settlementId, "debtor", `${me.displayName} membuka kembali transfer ${formatRupiah(settlement.amount)}: "${input.note}".`);
    recordNotification(t, notice.uid, notice.notice, now);
    return notice;
  });
  await notifyQuietly(notice.uid, notice.notice);
  return { ok: true as const };
}

export async function attachSettlementProof(actor: Actor, input: z.output<typeof attachProofInputSchema>) {
  const proof = { data: decodeImage(input.proof, LIMITS.maxProofBytes), mimeType: input.proof.mimeType };
  return db().runTransaction(async (t) => {
    const { ref, ctx, settlement } = await readSettlementTx(t, input.groupId, input.settlementId);
    const me = assertMember(ctx.members, actor.uid);
    assertSettlementPartyOrAdmin(settlement, me);
    // Grup tertutup: semua bukti sudah/akan dihapus (services/proofs.ts), jangan diisi ulang.
    assertGroupOpen(ctx.group);
    // Bukti baru menggantikan yang lama (satu dokumen per transfer).
    t.set(settlementProofRef(input.groupId, input.settlementId), proofDoc(proof, actor, me, Timestamp.now()));
    t.update(ref, { hasProof: true });
    return { ok: true as const };
  });
}
