/**
 * Use case grup: buat, ubah pengaturan, tutup, hapus.
 *
 * Biaya Firestore (perkiraan):
 *   createGroup  : 3 baca (grup, penanda penghapusan, profil) + (3 + jumlah teman) tulis
 *   updateGroup  : 1 + N anggota (+ transfer pending bila interval pengingat diubah) baca, 1+ tulis
 *   closeGroup   : 1 + N anggota + 1 summary baca, 1 tulis
 */
import { ApiError } from "../lib/errors";
import { logger } from "../lib/logger";
import { Timestamp } from "firebase-admin/firestore";
import {
  LIMITS,
  canCloseGroup,
  type GroupDoc,
  type MemberDoc,
  type SettlementDoc,
  type createGroupInputSchema,
  type groupOnlyInputSchema,
  type updateGroupInputSchema,
} from "@tally/core";
import type { z } from "zod";
import { db } from "../lib/admin";
import { deletedGroupsCol, groupRef, membersCol, settlementsCol, summaryRef, userRef } from "../lib/refs";
import { addDays } from "../lib/time";
import { assertAdmin, assertGroupOpen, assertMember, type Actor } from "../policies";
import { purgeGroupProofs } from "./proofs";
import { readGroupContext, readSummary, sameName, summaryDoc } from "./context";

export async function createGroup(actor: Actor, input: z.output<typeof createGroupInputSchema>) {
  // ID grup = clientRequestId → permintaan ulang (mis. sinyal putus) tidak membuat grup ganda.
  const groupId = input.clientRequestId;
  const allNames = [input.displayName, ...input.friendNames];
  if (allNames.some((name, i) => allNames.findIndex((other) => sameName(other, name)) !== i)) {
    throw new ApiError("invalid-argument", "Nama teman tidak boleh sama dengan namamu atau satu sama lain.");
  }

  return db().runTransaction(async (t) => {
    const [existing, deleted, userSnap] = await Promise.all([
      t.get(groupRef(groupId)),
      t.get(deletedGroupsCol().doc(groupId)),
      t.get(userRef(actor.uid)),
    ]);
    if (deleted.exists) throw new ApiError("already-exists", "ID permintaan sudah dipakai. Coba lagi.");
    if (existing.exists) {
      const group = existing.data() as GroupDoc<Timestamp>;
      if (group.createdBy !== actor.uid) throw new ApiError("already-exists", "ID permintaan sudah dipakai. Coba lagi.");
      return { groupId, memberId: group.ownerMemberId, duplicate: true };
    }

    const now = Timestamp.now();
    const ownerRef = membersCol(groupId).doc();
    const memberCount = 1 + input.friendNames.length;
    const group: GroupDoc<Timestamp> = {
      name: input.name,
      ownerMemberId: ownerRef.id,
      status: "open",
      memberUids: [actor.uid],
      adminUids: [actor.uid],
      pendingCount: 0,
      currentRound: null,
      roundCount: 0,
      memberCount,
      nextMemberOrder: memberCount,
      reminderIntervalDays: LIMITS.defaultReminderIntervalDays,
      createdBy: actor.uid,
      createdAt: now,
      updatedAt: now,
      closedAt: null,
    };
    const owner: MemberDoc<Timestamp> = {
      uid: actor.uid,
      displayName: input.displayName,
      role: "admin",
      order: 0,
      createdAt: now,
      joinedAt: now,
      paymentMethods: [],
    };

    t.create(groupRef(groupId), group);
    t.create(ownerRef, owner);
    input.friendNames.forEach((displayName, i) => {
      const friend: MemberDoc<Timestamp> = {
        uid: null,
        displayName,
        role: "member",
        order: i + 1,
        createdAt: now,
        joinedAt: null,
        paymentMethods: [],
      };
      t.create(membersCol(groupId).doc(), friend);
    });
    t.create(summaryRef(groupId), summaryDoc({ balances: {}, txSeq: 0, settledThroughSeq: 0, version: 0 }, now));
    if (!userSnap.exists) t.create(userRef(actor.uid), { name: input.displayName, createdAt: now });

    return { groupId, memberId: ownerRef.id, duplicate: false };
  });
}

export async function updateGroup(actor: Actor, input: z.output<typeof updateGroupInputSchema>) {
  return db().runTransaction(async (t) => {
    const ctx = await readGroupContext(t, input.groupId);
    const me = assertMember(ctx.members, actor.uid);
    assertAdmin(me);
    assertGroupOpen(ctx.group);

    // Bila interval pengingat berubah, jadwal pengingat transfer pending ikut disesuaikan.
    const pending =
      input.reminderIntervalDays !== undefined
        ? await t.get(settlementsCol(input.groupId).where("status", "==", "pending"))
        : null;

    const now = Timestamp.now();
    const patch: Partial<GroupDoc<Timestamp>> = { updatedAt: now };
    if (input.name !== undefined) patch.name = input.name;
    if (input.reminderIntervalDays !== undefined) patch.reminderIntervalDays = input.reminderIntervalDays;
    t.update(groupRef(input.groupId), patch);

    for (const doc of pending?.docs ?? []) {
      const days = input.reminderIntervalDays!;
      const next: Partial<SettlementDoc<Timestamp>> = { nextReminderAt: days > 0 ? addDays(now, days) : null };
      t.update(doc.ref, next);
    }
    return { ok: true as const };
  });
}

export async function closeGroup(actor: Actor, input: z.output<typeof groupOnlyInputSchema>) {
  await db().runTransaction(async (t) => {
    // Dokumen grup dibaca di dalam transaksi. markSettlementPaid dan settleUp juga menulis
    // dokumen grup ini, jadi permintaan bersamaan pasti terserialisasi oleh Firestore.
    const ctx = await readGroupContext(t, input.groupId);
    const summary = await readSummary(t, input.groupId);
    const me = assertMember(ctx.members, actor.uid);
    assertAdmin(me);

    const check = canCloseGroup(ctx.group, summary);
    if (!check.ok) {
      const messages = {
        already_closed: "Grup ini sudah ditutup.",
        pending_transfers: `Masih ada ${ctx.group.pendingCount} transfer yang belum lunas.`,
        unsettled_balances: "Masih ada saldo yang belum di-settle. Lakukan settle up dulu.",
      } as const;
      throw new ApiError("failed-precondition", messages[check.reason], { reason: check.reason });
    }

    const now = Timestamp.now();
    // proofsPurged: false ditulis bersama status closed → cron tahu grup ini masih perlu dibersihkan.
    t.update(groupRef(input.groupId), { status: "closed", closedAt: now, updatedAt: now, proofsPurged: false });
  });

  // Di luar transaksi: jumlah bukti bisa melebihi batas operasi satu transaksi. Grup sudah
  // tertutup (tidak ada bukti baru), jadi aman dihapus bertahap; bila gagal, cron melanjutkan.
  await purgeGroupProofs(input.groupId).catch((error: unknown) =>
    logger.error("Gagal menghapus bukti bayar grup tertutup; cron akan melanjutkan", { groupId: input.groupId, error }),
  );
  return { ok: true as const };
}

export async function deleteGroup(actor: Actor, input: z.output<typeof groupOnlyInputSchema>) {
  const { groupId } = input;
  await db().runTransaction(async (t) => {
    const { group, members } = await readGroupContext(t, groupId);
    assertAdmin(assertMember(members, actor.uid));
    if (group.status !== "closed") {
      throw new ApiError("failed-precondition", "Grup hanya bisa dihapus setelah ditutup.");
    }

    // Dokumen induk memberi akses ke data grup. Hapus akses dan catat pekerjaan dalam satu transaksi.
    t.create(deletedGroupsCol().doc(groupId), { needsCleanup: true });
    t.delete(groupRef(groupId));
  });

  await purgeDeletedGroup(groupId);
  return { ok: true as const };
}

async function purgeDeletedGroup(groupId: string): Promise<boolean> {
  try {
    // Firestore menyimpan subkoleksi walau dokumen induk hilang, termasuk riwayat transaksi bertingkat.
    await db().recursiveDelete(groupRef(groupId));
    // Simpan penanda minimal agar pengulangan createGroup dengan ID lama tidak membangkitkan grup.
    await deletedGroupsCol().doc(groupId).update({ needsCleanup: false });
    return true;
  } catch (error) {
    logger.error("Pembersihan grup terhapus akan dilanjutkan oleh cron", { groupId, error });
    return false;
  }
}

export async function purgeDeletedGroups(limit = 20): Promise<{ cleaned: number }> {
  const pending = await deletedGroupsCol().where("needsCleanup", "==", true).limit(limit).select().get();
  let cleaned = 0;
  for (const group of pending.docs) {
    if (await purgeDeletedGroup(group.id)) cleaned += 1;
  }
  return { cleaned };
}
