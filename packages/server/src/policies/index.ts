/**
 * SATU tempat aturan akses (CLAUDE.md §7). Fungsi di sini murni: menerima data yang sudah
 * dibaca (biasanya di dalam transaksi Firestore) dan melempar ApiError bila ditolak.
 *
 * Catatan privasi: untuk grup yang tidak ada DAN grup yang bukan milikmu, pesan dan kodenya
 * sama ("permission-denied"), supaya orang luar tidak bisa menebak ID grup yang valid.
 */
import { ApiError } from "../lib/errors";
import type { ApiRequest } from "../http";
import type { Timestamp } from "firebase-admin/firestore";
import type { GroupDoc, MemberDoc, SettlementDoc, TransactionDoc } from "@tally/core";

export interface Actor {
  uid: string;
  isAnonymous: boolean;
  email: string | null;
}

export type Member = MemberDoc<Timestamp> & { id: string };

export const NO_ACCESS_MESSAGE = "Grup tidak ditemukan atau kamu tidak punya akses.";

/**
 * (a) Identitas SELALU diambil dari `request.auth` — token ID yang sudah diverifikasi
 * Admin SDK di http.ts (`verifyIdToken`) — tidak pernah dari body permintaan.
 */
export function assertAuth(request: Pick<ApiRequest, "auth">): Actor {
  const auth = request.auth;
  if (!auth?.uid) throw new ApiError("unauthenticated", "Kamu perlu masuk dulu.");
  return {
    uid: auth.uid,
    isAnonymous: auth.token.firebase?.sign_in_provider === "anonymous",
    email: auth.token.email ?? null,
  };
}

/** Membuat grup butuh akun permanen: akun tamu bisa hilang bila data peramban dihapus. */
export function assertNotAnonymous(actor: Actor): void {
  if (actor.isAnonymous) {
    throw new ApiError(
      "permission-denied",
      "Masuk dengan Google atau email dulu untuk membuat grup. Akun tamu bisa dihubungkan tanpa kehilangan grupmu.",
    );
  }
}

export function assertGroupExists<T>(group: T | undefined): asserts group is T {
  if (!group) throw new ApiError("permission-denied", NO_ACCESS_MESSAGE);
}

/** (b) Keanggotaan diperiksa dari dokumen anggota yang dibaca di dalam transaksi yang sama. */
export function assertMember(members: readonly Member[], uid: string): Member {
  const member = members.find((m) => m.uid === uid);
  if (!member) throw new ApiError("permission-denied", NO_ACCESS_MESSAGE);
  return member;
}

export function assertAdmin(member: Member): void {
  if (member.role !== "admin") {
    throw new ApiError("permission-denied", "Hanya admin grup yang bisa melakukan ini.");
  }
}

export function assertGroupOpen(group: Pick<GroupDoc<Timestamp>, "status">): void {
  if (group.status !== "open") {
    throw new ApiError("failed-precondition", "Grup ini sudah ditutup; tidak bisa diubah lagi.");
  }
}

export function assertCanEditTransaction(tx: Pick<TransactionDoc<Timestamp>, "createdByMember">, member: Member): void {
  if (tx.createdByMember !== member.id && member.role !== "admin") {
    throw new ApiError("permission-denied", "Hanya pembuat transaksi atau admin yang bisa mengubahnya.");
  }
}

type SettlementParties = Pick<SettlementDoc<Timestamp>, "fromMember" | "toMember">;

export function assertSettlementParty(settlement: SettlementParties, member: Member): void {
  if (member.id !== settlement.fromMember && member.id !== settlement.toMember) {
    throw new ApiError("permission-denied", "Hanya pembayar atau penerima transfer ini yang bisa menandainya.");
  }
}

export function assertSettlementPartyOrAdmin(settlement: SettlementParties, member: Member): void {
  if (member.id !== settlement.fromMember && member.id !== settlement.toMember && member.role !== "admin") {
    throw new ApiError("permission-denied", "Hanya pembayar, penerima, atau admin yang bisa melakukan ini.");
  }
}

export function assertSettlementRecipient(settlement: SettlementParties, member: Member): void {
  if (member.id !== settlement.toMember) {
    throw new ApiError("permission-denied", "Hanya penerima transfer yang bisa membuka ulang tanda lunas.");
  }
}

/**
 * Siapa yang bertindak sebagai PENERIMA transfer (boleh mengonfirmasi, menolak, menerima langsung,
 * atau membuka ulang): penerima itu sendiri, atau admin bila penerima belum punya akun (nama yang
 * belum diklaim lewat tautan). Keputusan Juan 2026-10-29 (opsi 1a).
 */
export function recipientActor(settlement: SettlementParties, me: Member, members: readonly Member[]): "recipient" | "admin" | null {
  if (me.id === settlement.toMember) return "recipient";
  const recipient = members.find((m) => m.id === settlement.toMember);
  if (me.role === "admin" && recipient && !recipient.uid) return "admin";
  return null;
}

export function assertRecipientActor(settlement: SettlementParties, me: Member, members: readonly Member[]): "recipient" | "admin" {
  const role = recipientActor(settlement, me, members);
  if (!role) {
    throw new ApiError(
      "permission-denied",
      "Hanya penerima transfer ini (atau admin, bila penerima belum punya akun) yang bisa melakukan ini.",
    );
  }
  return role;
}

export function assertRecipientOrAdmin(settlement: SettlementParties, member: Member): void {
  if (member.id !== settlement.toMember && member.role !== "admin") {
    throw new ApiError("permission-denied", "Hanya penerima transfer atau admin yang bisa mengirim pengingat.");
  }
}
