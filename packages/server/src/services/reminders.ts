import { Timestamp, type DocumentReference } from "firebase-admin/firestore";
import {
  formatRupiah,
  type GroupDoc,
  type ReminderDoc,
  type ReminderResult,
  type SettlementOnlyInput,
  type SettlementDoc,
} from "@tally/core";
import { db } from "../lib/admin";
import { ApiError } from "../lib/errors";
import { logger } from "../lib/logger";
import { groupRef, membersCol, remindersCol, settlementsCol } from "../lib/refs";
import { addDays } from "../lib/time";
import { assertGroupExists, assertGroupOpen, assertMember, assertRecipientOrAdmin, type Actor, type Member } from "../policies";
import { recordNotification, sendPush, type Notice } from "./notify";

interface ReservedReminder {
  uid: string | null;
  notice: Notice;
  logRef: DocumentReference;
}

/**
 * Manual dan cron memakai transaksi yang sama. Status, izin dan jadwal diperiksa sebelum
 * mencatat pengingat dan memajukan jadwal, sehingga pemanggilan bersamaan tidak mengirim ganda.
 */
async function reserveReminder(input: SettlementOnlyInput, actor: Actor | null): Promise<ReservedReminder | null> {
  const { groupId, settlementId } = input;
  const ref = settlementsCol(groupId).doc(settlementId);
  const members = membersCol(groupId);
  return db().runTransaction(async (t) => {
    const [g, s, caller] = await Promise.all([
      t.get(groupRef(groupId)),
      t.get(ref),
      actor ? t.get(members.where("uid", "==", actor.uid).limit(1)) : null,
    ]);
    const group = g.data() as GroupDoc<Timestamp> | undefined;
    const settlement = s.data() as SettlementDoc<Timestamp> | undefined;
    const now = Timestamp.now();
    if (actor) {
      assertGroupExists(group);
      const me = assertMember(caller!.docs.map((doc) => ({ ...doc.data(), id: doc.id }) as Member), actor.uid);
      if (!settlement) throw new ApiError("not-found", "Transfer tidak ditemukan.");
      assertRecipientOrAdmin(settlement, me);
      assertGroupOpen(group);
      if (settlement.status === "claimed") {
        throw new ApiError("failed-precondition", "Transfer ini menunggu konfirmasi penerima.");
      }
      if (settlement.status !== "pending") throw new ApiError("failed-precondition", "Transfer ini sudah lunas.");
    }
    if (!group || group.status !== "open" || !settlement || settlement.status !== "pending") return null;
    const interval = group.reminderIntervalDays;
    if (!actor && (interval === 0 || !settlement.nextReminderAt || settlement.nextReminderAt.toMillis() > now.toMillis())) return null;

    const lastAttempt = settlement.lastReminderAttemptAt ?? settlement.lastRemindedAt;
    if (lastAttempt && now.toMillis() - lastAttempt.toMillis() < 12 * 60 * 60_000) {
      if (!actor) return null;
      throw new ApiError("resource-exhausted", "Pengingat untuk transfer ini sudah diproses. Coba lagi nanti.");
    }

    const [debtor, creditor] = await t.getAll(members.doc(settlement.fromMember), members.doc(settlement.toMember));
    const uid = (debtor?.get("uid") as string | null | undefined) ?? null;
    const notice: Notice = {
      title: `Pengingat dari ${group.name}`,
      body: `Kamu masih perlu transfer ${formatRupiah(settlement.amount)} ke ${creditor?.get("displayName") ?? "penerima"}.`,
      path: `/groups/${groupId}/settle`,
      data: { groupId, settlementId },
    };
    recordNotification(t, uid, notice, now);
    const logRef = remindersCol(groupId).doc();
    const log: ReminderDoc<Timestamp> = {
      settlementId,
      toMember: settlement.fromMember,
      byUid: actor?.uid ?? null,
      sentAt: now,
      channel: uid ? "tally" : "none",
      delivered: uid ? 1 : 0,
      inApp: Boolean(uid),
    };
    t.create(logRef, log);
    t.update(ref, {
      lastReminderAttemptAt: now,
      nextReminderAt: interval > 0 ? addDays(now, interval) : null,
      ...(uid ? { lastRemindedAt: now, reminderCount: settlement.reminderCount + 1 } : {}),
    });
    return { uid, notice, logRef };
  });
}

async function deliver({ uid, notice, logRef }: ReservedReminder): Promise<ReminderResult> {
  if (!uid) return { inApp: false, push: 0 };
  const push = await sendPush(uid, notice).catch(() => {
    logger.warn("Gagal mengirim push pengingat", { path: notice.path });
    return 0;
  });
  if (push > 0) {
    await logRef.update({ channel: "fcm", delivered: 1 + push, push })
      .catch(() => logger.warn("Gagal mencatat kanal pengingat", { path: notice.path }));
  }
  return { inApp: true, push };
}

export async function sendSettlementReminder(actor: Actor, input: SettlementOnlyInput): Promise<ReminderResult> {
  const reserved = await reserveReminder(input, actor);
  if (!reserved) throw new ApiError("failed-precondition", "Transfer ini tidak bisa diingatkan.");
  return deliver(reserved);
}

/** Cron harian membaca transfer yang sudah masuk jadwal dan memprosesnya dalam kelompok kecil. */
export async function runScheduledReminders(limit = 200) {
  const due = await db()
    .collectionGroup("settlements")
    .where("status", "==", "pending")
    .where("nextReminderAt", "<=", Timestamp.now())
    .orderBy("nextReminderAt")
    .limit(limit)
    .get();

  let processed = 0;
  let delivered = 0;
  let inApp = 0;
  for (let start = 0; start < due.size; start += 8) {
    await Promise.all(due.docs.slice(start, start + 8).map(async (doc) => {
      const groupId = doc.ref.parent.parent!.id;
      try {
        const reserved = await reserveReminder({ groupId, settlementId: doc.id }, null);
        if (!reserved) return;
        const result = await deliver(reserved);
        processed++;
        delivered += result.push;
        inApp += Number(result.inApp);
      } catch (error) {
        logger.error("Gagal memproses pengingat", { groupId, settlementId: doc.id, error });
      }
    }));
  }
  return { processed, delivered, inApp };
}
