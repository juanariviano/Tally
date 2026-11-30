/**
 * Undangan & bergabung.
 *
 * Alur keamanan token:
 *   1. createInvite membuat 32 byte acak (token) → hanya SHA-256-nya yang disimpan sebagai ID
 *      dokumen `groups/{gid}/invites/{hash}`. Token mentah hanya ada di tautan.
 *   2. joinGroup menghitung hash dari token yang dikirim, mencarinya (collection group query),
 *      lalu DI DALAM transaksi memeriksa: belum dicabut, belum kedaluwarsa, belum dipakai (klaim).
 *   3. Dokumen undangan tidak pernah bisa dibaca klien (firestore.rules).
 *
 * Biaya: joinGroup ≈ 1 query + 1 undangan + 1 grup + N anggota + 1 user baca, 3–4 tulis
 * (klaim ulang menambah baca/tulis transfer milik anggota itu).
 */
import { ApiError } from "../lib/errors";
import { Timestamp, type DocumentReference } from "firebase-admin/firestore";
import {
  LIMITS,
  type GroupDoc,
  type InviteDoc,
  type InvitePreview,
  type InviteSummary,
  type MemberDoc,
  type createInviteInputSchema,
  type groupOnlyInputSchema,
  type joinGroupInputSchema,
  type previewInviteInputSchema,
  type revokeInviteInputSchema,
} from "@tally/core";
import type { z } from "zod";
import { adminAuth, db } from "../lib/admin";
import { groupRef, invitesCol, membersCol, settlementsCol, userRef } from "../lib/refs";
import { addDays, toIso } from "../lib/time";
import { hashToken, newInviteToken } from "../lib/tokens";
import { assertAdmin, assertGroupExists, assertGroupOpen, assertMember, type Actor, type Member } from "../policies";
import { readGroupContext, sameName } from "./context";

const INVALID_INVITE = "Tautan undangan tidak valid, sudah dipakai, atau sudah kedaluwarsa.";

function invalidInvite(): never {
  throw new ApiError("not-found", INVALID_INVITE);
}

function isUsable(invite: InviteDoc<Timestamp>, tokenHash: string, now: Timestamp): boolean {
  return (
    invite.tokenHash === tokenHash &&
    (invite.memberId === null || invite.claimFromUid !== undefined) &&
    !invite.revoked &&
    invite.expiresAt.toMillis() > now.toMillis() &&
    !(invite.singleUse && invite.uses > 0)
  );
}

function isSameClaimTarget(target: Member | undefined, invite: InviteDoc<Timestamp>): target is Member {
  return target?.role === "member" && target.uid === invite.claimFromUid;
}

async function canClaimMember(member: Member): Promise<boolean> {
  if (member.role !== "member") return false;
  if (member.uid === null) return true;
  try {
    const user = await adminAuth().getUser(member.uid);
    return !user.disabled && !user.email && !user.phoneNumber && user.providerData.length === 0;
  } catch (error) {
    if ((error as { code?: string }).code === "auth/user-not-found") return false;
    throw error;
  }
}

/** Mencari dokumen undangan dari hash token (collection group query, butuh indeks tokenHash). */
async function findInviteRef(tokenHash: string): Promise<DocumentReference | null> {
  const snap = await db().collectionGroup("invites").where("tokenHash", "==", tokenHash).limit(1).get();
  return snap.docs[0]?.ref ?? null;
}

export async function createInvite(actor: Actor, input: z.output<typeof createInviteInputSchema>) {
  const token = newInviteToken();
  const tokenHash = hashToken(token);
  return db().runTransaction(async (t) => {
    const ctx = await readGroupContext(t, input.groupId);
    const me = assertMember(ctx.members, actor.uid);
    assertAdmin(me);
    assertGroupOpen(ctx.group);

    const memberId = input.memberId ?? null;
    const target = memberId ? ctx.members.find((m) => m.id === memberId) : undefined;
    if (memberId) {
      if (!target) throw new ApiError("not-found", "Anggota yang akan diklaim tidak ditemukan.");
      if (!(await canClaimMember(target))) {
        throw new ApiError("failed-precondition", "Tautan klaim hanya untuk nama yang belum diklaim atau anggota dengan akun tamu aktif.");
      }
    }

    const now = Timestamp.now();
    const expiresAt = addDays(now, input.expiresInDays);
    const invite: InviteDoc<Timestamp> = {
      tokenHash,
      memberId,
      ...(target ? { claimFromUid: target.uid } : {}),
      singleUse: memberId !== null,
      expiresAt,
      revoked: false,
      uses: 0,
      createdBy: actor.uid,
      createdAt: now,
      lastUsedAt: null,
      usedBy: null,
    };
    t.create(invitesCol(input.groupId).doc(tokenHash), invite);
    return { inviteId: tokenHash, token, expiresAt: toIso(expiresAt) };
  });
}

export async function revokeInvite(actor: Actor, input: z.output<typeof revokeInviteInputSchema>) {
  return db().runTransaction(async (t) => {
    const ctx = await readGroupContext(t, input.groupId);
    const inviteRef = invitesCol(input.groupId).doc(input.inviteId);
    const inviteSnap = await t.get(inviteRef);
    const me = assertMember(ctx.members, actor.uid);
    assertAdmin(me);
    if (!inviteSnap.exists) throw new ApiError("not-found", "Undangan tidak ditemukan.");
    t.update(inviteRef, { revoked: true });
    return { ok: true as const };
  });
}

export async function listInvites(actor: Actor, input: z.output<typeof groupOnlyInputSchema>) {
  // Hanya membaca, tetapi tetap di dalam transaksi agar pemeriksaan admin & data konsisten.
  return db().runTransaction(
    async (t) => {
      const ctx = await readGroupContext(t, input.groupId);
      const me = assertMember(ctx.members, actor.uid);
      assertAdmin(me);
      const snap = await t.get(invitesCol(input.groupId).orderBy("createdAt", "desc").limit(50));
      const now = Date.now();
      const members = new Map(ctx.members.map((member) => [member.id, member]));
      const invites: InviteSummary[] = snap.docs.map((d) => {
        const invite = d.data() as InviteDoc<Timestamp>;
        const target = invite.memberId ? members.get(invite.memberId) : undefined;
        return {
          inviteId: d.id,
          memberId: invite.memberId,
          memberName: target?.displayName ?? null,
          singleUse: invite.singleUse,
          uses: invite.uses,
          revoked: invite.revoked || (invite.memberId !== null && !isSameClaimTarget(target, invite)),
          expired: invite.expiresAt.toMillis() <= now,
          createdAt: toIso(invite.createdAt),
          expiresAt: toIso(invite.expiresAt),
        };
      });
      return { invites };
    },
    { readOnly: true },
  );
}

/** Pratinjau undangan untuk halaman /join/[token]. Tidak butuh login (dibatasi per IP). */
export async function previewInvite(input: z.output<typeof previewInviteInputSchema>): Promise<InvitePreview> {
  const tokenHash = hashToken(input.token);
  const inviteRef = await findInviteRef(tokenHash);
  if (!inviteRef) invalidInvite();
  const groupId = inviteRef.parent.parent!.id;

  const [inviteSnap, groupSnap, membersSnap] = await Promise.all([
    inviteRef.get(),
    groupRef(groupId).get(),
    membersCol(groupId).get(),
  ]);
  const invite = inviteSnap.data() as InviteDoc<Timestamp> | undefined;
  const group = groupSnap.data() as GroupDoc<Timestamp> | undefined;
  if (!invite || !group || !isUsable(invite, tokenHash, Timestamp.now())) invalidInvite();

  const members = membersSnap.docs.map((d) => ({ id: d.id, ...(d.data() as MemberDoc<Timestamp>) }));
  const target = invite.memberId ? members.find((m) => m.id === invite.memberId) : undefined;
  if (invite.memberId && !isSameClaimTarget(target, invite)) invalidInvite();
  return {
    groupName: group.name,
    groupStatus: group.status,
    inviterName: members.find((m) => m.uid === invite.createdBy)?.displayName ?? null,
    memberName: target?.displayName ?? null,
    memberCount: members.length,
    expiresAt: toIso(invite.expiresAt),
  };
}

export async function joinGroup(actor: Actor, input: z.output<typeof joinGroupInputSchema>) {
  const tokenHash = hashToken(input.token);
  const inviteRef = await findInviteRef(tokenHash);
  if (!inviteRef) invalidInvite();
  const groupId = inviteRef.parent.parent!.id; // grup diambil dari lokasi undangan, BUKAN dari klien

  return db().runTransaction(async (t) => {
    // ── Baca semua dulu (aturan transaksi Firestore: semua baca sebelum tulis) ──
    const [inviteSnap, groupSnap, membersSnap, userSnap] = await Promise.all([
      t.get(inviteRef),
      t.get(groupRef(groupId)),
      t.get(membersCol(groupId).orderBy("order")),
      t.get(userRef(actor.uid)),
    ]);
    const invite = inviteSnap.data() as InviteDoc<Timestamp> | undefined;
    const group = groupSnap.data() as GroupDoc<Timestamp> | undefined;
    const now = Timestamp.now();
    if (!invite || !isUsable(invite, tokenHash, now)) invalidInvite();
    assertGroupExists(group);
    const members = membersSnap.docs.map((d) => ({ id: d.id, ...(d.data() as MemberDoc<Timestamp>) }));

    // Sudah anggota → idempoten, undangan tidak terpakai.
    const existing = members.find((m) => m.uid === actor.uid);
    if (existing) return { groupId, memberId: existing.id, alreadyMember: true };
    assertGroupOpen(group);

    if (invite.memberId) {
      // ── Tautan klaim: ikat nama yang dibuat admin ke akun ini ──
      const target = members.find((m) => m.id === invite.memberId);
      if (!isSameClaimTarget(target, invite) || group.adminUids.includes(target.uid ?? "")) invalidInvite();
      const newName = input.displayName ?? target.displayName;
      if (members.some((m) => m.id !== target.id && sameName(m.displayName, newName))) {
        throw new ApiError("already-exists", "Nama ini sudah dipakai anggota lain.");
      }
      // UID pihak transfer ikut diperbarui untuk pemeriksaan akses bukti bayar.
      const [fromSnap, toSnap] = await Promise.all([
        t.get(settlementsCol(groupId).where("fromMember", "==", target.id)),
        t.get(settlementsCol(groupId).where("toMember", "==", target.id)),
      ]);
      if (!(await canClaimMember(target))) invalidInvite();

      // ── Tulis ──
      const previousUid = target.uid; // terisi bila ini klaim ulang (akun tamu lama hilang)
      t.update(membersCol(groupId).doc(target.id), {
        uid: actor.uid,
        displayName: newName,
        joinedAt: target.joinedAt ?? now,
      });
      t.update(groupRef(groupId), {
        memberUids: [...new Set([...group.memberUids.filter((uid) => uid !== previousUid), actor.uid])],
        updatedAt: now,
      });
      fromSnap.docs.forEach((d) => t.update(d.ref, { fromUid: actor.uid }));
      toSnap.docs.forEach((d) => t.update(d.ref, { toUid: actor.uid }));
      t.update(inviteRef, { uses: invite.uses + 1, revoked: true, usedBy: actor.uid, lastUsedAt: now });
      if (!userSnap.exists) t.create(userRef(actor.uid), { name: newName, createdAt: now });
      return { groupId, memberId: target.id, alreadyMember: false };
    }

    // ── Undangan umum: buat anggota baru ──
    if (!input.displayName) {
      throw new ApiError("invalid-argument", "Isi namamu dulu.", { fieldErrors: { displayName: ["Isi namamu dulu."] } });
    }
    if (group.memberCount >= LIMITS.maxMembers) {
      throw new ApiError("failed-precondition", `Grup sudah penuh (maksimal ${LIMITS.maxMembers} anggota).`);
    }
    if (members.some((m) => sameName(m.displayName, input.displayName!))) {
      throw new ApiError(
        "already-exists",
        "Nama ini sudah ada di grup. Kalau itu kamu, minta admin membuat tautan klaim untuk namamu.",
      );
    }
    const memberRef = membersCol(groupId).doc();
    const member: MemberDoc<Timestamp> = {
      uid: actor.uid,
      displayName: input.displayName,
      role: "member",
      order: group.nextMemberOrder,
      createdAt: now,
      joinedAt: now,
      paymentMethods: [],
    };
    t.create(memberRef, member);
    t.update(groupRef(groupId), {
      memberUids: [...new Set([...group.memberUids, actor.uid])],
      memberCount: group.memberCount + 1,
      nextMemberOrder: group.nextMemberOrder + 1,
      updatedAt: now,
    });
    t.update(inviteRef, { uses: invite.uses + 1, lastUsedAt: now });
    if (!userSnap.exists) t.create(userRef(actor.uid), { name: input.displayName, createdAt: now });
    return { groupId, memberId: memberRef.id, alreadyMember: false };
  });
}
