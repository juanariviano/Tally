import { randomUUID } from "node:crypto";
import type { DecodedIdToken } from "firebase-admin/auth";
import type { Timestamp } from "firebase-admin/firestore";
import { expect } from "vitest";
import {
  computeBalances,
  normalizeBalances,
  type GroupDoc,
  type MemberDoc,
  type SettlementDoc,
  type SummaryDoc,
  type TransactionDoc,
} from "@tally/core";
import type { ApiRequest } from "../src/http";
import { db } from "../src/lib/admin";
import { groupRef, membersCol, settlementsCol, summaryRef, transactionsCol } from "../src/lib/refs";
import { createGroupHandler } from "../src/handlers/groups";
import { createInviteHandler, joinGroupHandler } from "../src/handlers/invites";
import { settleUpHandler } from "../src/handlers/settlements";
import { addTransactionHandler } from "../src/handlers/transactions";

export const rid = () => randomUUID();

/**
 * Permintaan API palsu, seolah sudah lewat http.ts. `uid: null` = tidak login.
 * Identitas hanya lewat `auth` (token yang di produksi diverifikasi `verifyIdToken`).
 */
export function req(
  uid: string | null,
  data: unknown,
  opts: { anonymous?: boolean; ip?: string } = {},
): ApiRequest {
  const token = {
    uid,
    sub: uid,
    aud: "demo-tally",
    iss: "https://securetoken.google.com/demo-tally",
    iat: 0,
    exp: 0,
    auth_time: 0,
    email: opts.anonymous ? undefined : `${uid}@contoh.id`,
    firebase: { sign_in_provider: opts.anonymous ? "anonymous" : "google.com", identities: {} },
  } as DecodedIdToken;
  return { data, auth: uid ? { uid, token } : null, ip: opts.ip ?? "127.0.0.1" };
}

export async function expectCode(promise: Promise<unknown>, code: string) {
  await expect(promise).rejects.toMatchObject({ code });
}

export interface TestGroup {
  groupId: string;
  ownerMemberId: string;
  /** displayName → memberId */
  ids: Record<string, string>;
}

/**
 * Membuat grup milik `ownerUid` dengan nama-nama teman yang belum diklaim.
 * Nama tampilan pemilik = uid dengan huruf depan kapital ("alice" → "Alice").
 */
export async function setupGroup(ownerUid = "alice", friendNames = ["Budi", "Citra"]): Promise<TestGroup> {
  const ownerName = ownerUid.charAt(0).toUpperCase() + ownerUid.slice(1);
  const result = await createGroupHandler(
    req(ownerUid, { clientRequestId: rid(), name: "Liburan Bali", displayName: ownerName, friendNames }),
  );
  return { groupId: result.groupId, ownerMemberId: result.memberId, ids: await memberIdsByName(result.groupId) };
}

export async function memberIdsByName(groupId: string): Promise<Record<string, string>> {
  const snap = await membersCol(groupId).get();
  return Object.fromEntries(snap.docs.map((d) => [(d.data() as MemberDoc<Timestamp>).displayName, d.id]));
}

/** Admin `ownerUid` membuat undangan umum, lalu `uid` bergabung dengan nama `name`. */
export async function joinAs(group: TestGroup, uid: string, name: string, ownerUid = "alice") {
  const invite = await createInviteHandler(req(ownerUid, { groupId: group.groupId }));
  const joined = await joinGroupHandler(req(uid, { token: invite.token, displayName: name }));
  group.ids[name] = joined.memberId;
  return joined;
}

export async function readGroup(groupId: string) {
  return (await groupRef(groupId).get()).data() as GroupDoc<Timestamp>;
}

export async function readSummaryDoc(groupId: string) {
  return (await summaryRef(groupId).get()).data() as SummaryDoc<Timestamp>;
}

export async function readSettlements(groupId: string) {
  const snap = await settlementsCol(groupId).get();
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as SettlementDoc<Timestamp>) }));
}

/** Invarian 8 di Firestore: summary == hitung ulang dari transaksi terbuka yang tidak dihapus. */
export async function expectSummaryMatchesTransactions(groupId: string) {
  const summary = await readSummaryDoc(groupId);
  const snap = await transactionsCol(groupId).get();
  const open = snap.docs
    .map((d) => d.data() as TransactionDoc<Timestamp>)
    .filter((t) => !t.deleted && t.seq > summary.settledThroughSeq);
  expect(normalizeBalances(summary.balances)).toEqual(normalizeBalances(computeBalances(open)));
}

/** Invarian 9 di Firestore: pendingCount == jumlah settlement yang belum lunas (pending + claimed). */
export async function expectPendingCountConsistent(groupId: string) {
  const group = await readGroup(groupId);
  const unpaid = (await readSettlements(groupId)).filter((s) => s.status !== "paid").length;
  expect(group.pendingCount).toBe(unpaid);
  if (group.status === "closed") expect(unpaid).toBe(0); // invarian 7
}

/** Foto JPEG minimal (magic bytes FF D8 FF) untuk test bukti bayar & scan. */
export const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.from("foto bukti transfer")]);
export const jpeg = (data = JPEG) => ({ mimeType: "image/jpeg", dataBase64: data.toString("base64") });

/** alice (admin) membayari villa; budi & carol berutang → dua transfer pending ke alice; dina anggota biasa. */
export async function setupGroupWithTransfers(): Promise<TestGroup> {
  const g = await setupGroup("alice", []);
  await joinAs(g, "budi", "Budi");
  await joinAs(g, "carol", "Carol");
  await joinAs(g, "dina", "Dina");
  await addTransactionHandler(
    req("alice", {
      groupId: g.groupId,
      clientRequestId: rid(),
      title: "Villa",
      total: 90_000,
      payers: [{ memberId: g.ids["Alice"]!, amount: 90_000 }],
      split: { mode: "equal", memberIds: [g.ids["Alice"]!, g.ids["Budi"]!, g.ids["Carol"]!] },
    }),
  );
  const summary = await readSummaryDoc(g.groupId);
  await settleUpHandler(req("alice", { groupId: g.groupId, clientRequestId: rid(), expectedSummaryVersion: summary.version }));
  return g;
}

export async function transferFrom(g: TestGroup, name: string) {
  return (await readSettlements(g.groupId)).find((s) => s.fromMember === g.ids[name])!;
}

export { db };
