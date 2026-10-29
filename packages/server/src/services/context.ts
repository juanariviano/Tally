/**
 * Membaca dokumen grup + seluruh anggota di dalam transaksi Firestore.
 * Biaya: 1 baca (grup) + N baca (anggota, maks 50). Anggota dibaca lengkap karena dipakai
 * untuk memeriksa keanggotaan, memvalidasi ID payer/split, dan tie-break pembulatan.
 */
import type { Timestamp, Transaction } from "firebase-admin/firestore";
import type { GroupDoc, MemberDoc, SummaryDoc, SummaryState } from "@tally/core";
import { groupRef, membersCol, summaryRef } from "../lib/refs";
import { assertGroupExists, type Member } from "../policies";

export interface GroupContext {
  groupId: string;
  group: GroupDoc<Timestamp>;
  members: Member[];
  /** ID anggota dalam urutan bergabung (tie-break pembulatan). */
  memberOrder: string[];
}

export async function readGroupContext(t: Transaction, groupId: string): Promise<GroupContext> {
  const [groupSnap, membersSnap] = await Promise.all([
    t.get(groupRef(groupId)),
    t.get(membersCol(groupId).orderBy("order")),
  ]);
  const group = groupSnap.data() as GroupDoc<Timestamp> | undefined;
  assertGroupExists(group);
  const members = membersSnap.docs.map((d) => ({ id: d.id, ...(d.data() as MemberDoc<Timestamp>) }));
  return { groupId, group, members, memberOrder: members.map((m) => m.id) };
}

export async function readSummary(t: Transaction, groupId: string): Promise<SummaryState> {
  const snap = await t.get(summaryRef(groupId));
  const doc = snap.data() as SummaryDoc<Timestamp> | undefined;
  if (!doc) return { balances: {}, txSeq: 0, settledThroughSeq: 0, version: 0 };
  return { balances: doc.balances, txSeq: doc.txSeq, settledThroughSeq: doc.settledThroughSeq, version: doc.version };
}

export function summaryDoc(state: SummaryState, now: Timestamp): SummaryDoc<Timestamp> {
  return {
    balances: state.balances,
    txSeq: state.txSeq,
    settledThroughSeq: state.settledThroughSeq,
    version: state.version,
    updatedAt: now,
  };
}

/** Nama dibandingkan tanpa beda huruf besar/kecil dan spasi ganda. */
export function sameName(a: string, b: string): boolean {
  return a.trim().replace(/\s+/g, " ").toLowerCase() === b.trim().replace(/\s+/g, " ").toLowerCase();
}
