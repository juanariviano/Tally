/**
 * Pengingat transfer yang belum lunas (tahap 3).
 *
 * Kanal: Firebase Cloud Messaging (web push, gratis di paket Spark) ke semua perangkat pembayar.
 * Cadangan email lewat ekstensi Firebase dihapus karena ekstensi butuh paket Blaze (ADR 0009);
 * pengguna tanpa perangkat terdaftar tetap bisa diingatkan lewat tombol WhatsApp di aplikasi.
 * Setiap pengiriman dicatat di `groups/{gid}/reminders`.
 *
 * Biaya cron harian ≈ (transfer jatuh tempo) × (1 grup + N anggota + perangkat) baca.
 */
import { ApiError } from "../lib/errors";
import { logger } from "../lib/logger";
import { Timestamp } from "firebase-admin/firestore";
import {
  formatRupiah,
  type GroupDoc,
  type MemberDoc,
  type ReminderDoc,
  type SettlementDoc,
  type settlementOnlyInputSchema,
} from "@tally/core";
import type { z } from "zod";
import { db } from "../lib/admin";
import { groupRef, membersCol, remindersCol, settlementsCol } from "../lib/refs";
import { addDays } from "../lib/time";
import { shortHash } from "../lib/tokens";
import { assertMember, assertRecipientOrAdmin, type Actor } from "../policies";
import { sendPush } from "./notify";
import { enforceRateLimit } from "./rateLimit";

type Channel = ReminderDoc<Timestamp>["channel"];

interface ReminderTarget {
  groupId: string;
  groupName: string;
  settlementId: string;
  settlement: SettlementDoc<Timestamp>;
  debtor: MemberDoc<Timestamp>;
  creditor: MemberDoc<Timestamp>;
}

/** Mengirim pengingat lewat FCM. Tidak menulis log. */
async function deliver(target: ReminderTarget): Promise<{ delivered: number; channel: Channel }> {
  const uid = target.debtor.uid;
  if (!uid) return { delivered: 0, channel: "none" }; // nama belum diklaim → tidak ada akun untuk dihubungi

  const delivered = await sendPush(uid, {
    title: `Pengingat dari ${target.groupName}`,
    body: `Kamu masih perlu transfer ${formatRupiah(target.settlement.amount)} ke ${target.creditor.displayName}.`,
    path: `/groups/${target.groupId}/settle`,
    data: { groupId: target.groupId, settlementId: target.settlementId },
  });
  return delivered > 0 ? { delivered, channel: "fcm" } : { delivered: 0, channel: "none" };
}

/** Mencatat pengingat & menjadwalkan pengingat berikutnya, di dalam transaksi. */
async function recordReminder(
  target: ReminderTarget,
  result: { delivered: number; channel: Channel },
  byUid: string | null,
  intervalDays: number,
) {
  const ref = settlementsCol(target.groupId).doc(target.settlementId);
  await db().runTransaction(async (t) => {
    const snap = await t.get(ref);
    const current = snap.data() as SettlementDoc<Timestamp> | undefined;
    if (!current || current.status !== "pending") return; // sudah lunas di tengah jalan
    const now = Timestamp.now();
    const log: ReminderDoc<Timestamp> = {
      settlementId: target.settlementId,
      toMember: target.settlement.fromMember,
      channel: result.channel,
      byUid,
      sentAt: now,
      delivered: result.delivered,
    };
    t.create(remindersCol(target.groupId).doc(), log);
    t.update(ref, {
      reminderCount: current.reminderCount + 1,
      lastRemindedAt: now,
      nextReminderAt: intervalDays > 0 ? addDays(now, intervalDays) : null,
    });
  });
}

/** Pengingat manual: penerima transfer (atau admin) menekan tombol "Ingatkan". */
export async function sendSettlementReminder(actor: Actor, input: z.output<typeof settlementOnlyInputSchema>) {
  const [groupSnap, membersSnap, settlementSnap] = await Promise.all([
    groupRef(input.groupId).get(),
    membersCol(input.groupId).get(),
    settlementsCol(input.groupId).doc(input.settlementId).get(),
  ]);
  const group = groupSnap.data() as GroupDoc<Timestamp> | undefined;
  if (!group) throw new ApiError("permission-denied", "Grup tidak ditemukan atau kamu tidak punya akses.");
  const members = membersSnap.docs.map((d) => ({ id: d.id, ...(d.data() as MemberDoc<Timestamp>) }));
  const me = assertMember(members, actor.uid);
  const settlement = settlementSnap.data() as SettlementDoc<Timestamp> | undefined;
  if (!settlement) throw new ApiError("not-found", "Transfer tidak ditemukan.");
  assertRecipientOrAdmin(settlement, me);
  if (settlement.status === "claimed") {
    throw new ApiError("failed-precondition", "Transfer ini sudah ditandai dibayar dan sedang menunggu konfirmasi penerima.");
  }
  if (settlement.status !== "pending") throw new ApiError("failed-precondition", "Transfer ini sudah lunas.");

  // Maksimal 1 pengingat manual per transfer per 12 jam, supaya tidak jadi spam.
  await enforceRateLimit(
    `remind_${shortHash(`${input.groupId}/${input.settlementId}`)}`,
    1,
    12 * 60 * 60,
    "Pengingat untuk transfer ini sudah dikirim. Coba lagi nanti.",
  );

  const target: ReminderTarget = {
    groupId: input.groupId,
    groupName: group.name,
    settlementId: input.settlementId,
    settlement,
    debtor: members.find((m) => m.id === settlement.fromMember)!,
    creditor: members.find((m) => m.id === settlement.toMember)!,
  };
  const result = await deliver(target);
  await recordReminder(target, result, actor.uid, group.reminderIntervalDays);
  return result;
}

/**
 * Dipanggil Vercel Cron (apps/web/src/app/api/cron/reminders): cari transfer pending yang jatuh tempo pengingat
 * (collection group query, indeks status + nextReminderAt), kirim, catat.
 */
export async function runScheduledReminders(limit = 200): Promise<{ processed: number; delivered: number }> {
  const now = Timestamp.now();
  const due = await db()
    .collectionGroup("settlements")
    .where("status", "==", "pending")
    .where("nextReminderAt", "<=", now)
    .orderBy("nextReminderAt")
    .limit(limit)
    .get();

  const groups = new Map<string, { group: GroupDoc<Timestamp>; members: (MemberDoc<Timestamp> & { id: string })[] }>();
  let delivered = 0;
  for (const doc of due.docs) {
    const groupId = doc.ref.parent.parent!.id;
    if (!groups.has(groupId)) {
      const [g, m] = await Promise.all([groupRef(groupId).get(), membersCol(groupId).get()]);
      groups.set(groupId, {
        group: g.data() as GroupDoc<Timestamp>,
        members: m.docs.map((d) => ({ id: d.id, ...(d.data() as MemberDoc<Timestamp>) })),
      });
    }
    const { group, members } = groups.get(groupId)!;
    const settlement = doc.data() as SettlementDoc<Timestamp>;
    if (!group || group.reminderIntervalDays === 0) {
      await doc.ref.update({ nextReminderAt: null }); // pengingat dimatikan admin
      continue;
    }
    const target: ReminderTarget = {
      groupId,
      groupName: group.name,
      settlementId: doc.id,
      settlement,
      debtor: members.find((m) => m.id === settlement.fromMember)!,
      creditor: members.find((m) => m.id === settlement.toMember)!,
    };
    try {
      const result = await deliver(target);
      delivered += result.delivered;
      await recordReminder(target, result, null, group.reminderIntervalDays);
    } catch (error) {
      logger.error("Gagal mengirim pengingat", { groupId, settlementId: doc.id, error });
    }
  }
  return { processed: due.size, delivered };
}
