/**
 * Use case anggota: admin menambah nama teman (belum diklaim), ubah nama/peran/rekening.
 *
 * Biaya: 1 + N anggota baca, 1–2 tulis per panggilan.
 */
import { ApiError } from "../lib/errors";
import { Timestamp } from "firebase-admin/firestore";
import {
  LIMITS,
  type GroupDoc,
  type MemberDoc,
  type addMemberInputSchema,
  type updateMemberInputSchema,
} from "@tally/core";
import type { z } from "zod";
import { db } from "../lib/admin";
import { groupRef, membersCol } from "../lib/refs";
import { assertAdmin, assertGroupOpen, assertMember, type Actor } from "../policies";
import { readGroupContext, sameName } from "./context";

export async function addMember(actor: Actor, input: z.output<typeof addMemberInputSchema>) {
  return db().runTransaction(async (t) => {
    const ctx = await readGroupContext(t, input.groupId);
    const me = assertMember(ctx.members, actor.uid);
    assertAdmin(me);
    assertGroupOpen(ctx.group);
    if (ctx.group.memberCount >= LIMITS.maxMembers) {
      throw new ApiError("failed-precondition", `Grup sudah penuh (maksimal ${LIMITS.maxMembers} anggota).`);
    }
    if (ctx.members.some((m) => sameName(m.displayName, input.displayName))) {
      throw new ApiError("already-exists", "Nama ini sudah ada di grup.");
    }

    const now = Timestamp.now();
    const ref = membersCol(input.groupId).doc();
    const member: MemberDoc<Timestamp> = {
      uid: null,
      displayName: input.displayName,
      role: "member",
      order: ctx.group.nextMemberOrder,
      createdAt: now,
      joinedAt: null,
      paymentMethods: [],
    };
    t.create(ref, member);
    t.update(groupRef(input.groupId), {
      memberCount: ctx.group.memberCount + 1,
      nextMemberOrder: ctx.group.nextMemberOrder + 1,
      updatedAt: now,
    });
    return { memberId: ref.id };
  });
}

export async function updateMember(actor: Actor, input: z.output<typeof updateMemberInputSchema>) {
  return db().runTransaction(async (t) => {
    const ctx = await readGroupContext(t, input.groupId);
    const me = assertMember(ctx.members, actor.uid);
    assertGroupOpen(ctx.group);
    const target = ctx.members.find((m) => m.id === input.memberId);
    if (!target) throw new ApiError("not-found", "Anggota tidak ditemukan.");

    const isSelf = target.id === me.id;
    const isAdmin = me.role === "admin";
    const patch: Partial<MemberDoc<Timestamp>> = {};
    const groupPatch: Partial<GroupDoc<Timestamp>> = {};

    if (input.displayName !== undefined) {
      if (!isSelf && !isAdmin) throw new ApiError("permission-denied", "Kamu hanya bisa mengubah namamu sendiri.");
      if (ctx.members.some((m) => m.id !== target.id && sameName(m.displayName, input.displayName!))) {
        throw new ApiError("already-exists", "Nama ini sudah dipakai anggota lain.");
      }
      patch.displayName = input.displayName;
    }

    if (input.paymentMethods !== undefined) {
      // Rekening milik sendiri; admin boleh mengisi untuk nama yang belum punya akun.
      if (!isSelf && !(isAdmin && target.uid === null)) {
        throw new ApiError("permission-denied", "Kamu hanya bisa mengubah info rekeningmu sendiri.");
      }
      patch.paymentMethods = input.paymentMethods;
    }

    if (input.whatsAppPhone !== undefined) {
      if (!isSelf) throw new ApiError("permission-denied", "Kamu hanya bisa mengubah nomor WhatsApp milikmu sendiri.");
      patch.whatsAppPhone = input.whatsAppPhone;
    }

    if (input.role !== undefined && input.role !== target.role) {
      assertAdmin(me);
      if (input.role === "admin") {
        if (target.uid === null) {
          throw new ApiError("failed-precondition", "Nama ini belum punya akun. Undang dia bergabung dulu sebelum dijadikan admin.");
        }
        groupPatch.adminUids = [...new Set([...ctx.group.adminUids, target.uid])];
      } else {
        const admins = ctx.members.filter((m) => m.role === "admin");
        if (admins.length <= 1) throw new ApiError("failed-precondition", "Grup harus punya minimal satu admin.");
        groupPatch.adminUids = ctx.group.adminUids.filter((uid) => uid !== target.uid);
      }
      patch.role = input.role;
    }

    if (Object.keys(patch).length > 0) t.update(membersCol(input.groupId).doc(target.id), patch);
    if (Object.keys(groupPatch).length > 0) {
      t.update(groupRef(input.groupId), { ...groupPatch, updatedAt: Timestamp.now() });
    }
    return { ok: true as const };
  });
}
