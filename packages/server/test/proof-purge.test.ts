/**
 * Menutup grup menghapus SEMUA foto bukti bayar (data terbesar) agar database tidak penuh.
 * Riwayat transaksi & transfer tetap tersimpan. Penghapusan yang terputus dilanjutkan cron.
 */
import { Timestamp } from "firebase-admin/firestore";
import { describe, expect, it } from "vitest";
import { closeGroupHandler } from "../src/handlers/groups";
import { attachSettlementProofHandler, confirmSettlementHandler, markSettlementPaidHandler } from "../src/handlers/settlements";
import { groupRef, settlementProofRef, settlementsCol, transactionsCol } from "../src/lib/refs";
import { purgeClosedGroupProofs, purgeGroupProofs } from "../src/services/proofs";
import {
  expectCode,
  JPEG,
  jpeg,
  readGroup,
  readSettlements,
  req,
  setupGroupWithTransfers,
  transferFrom,
  type TestGroup,
} from "./helpers";

const proofsCol = (groupId: string) => groupRef(groupId).collection("settlementProofs");

/** Kedua transfer diklaim dengan bukti lalu dikonfirmasi Alice (penerima) → grup siap ditutup. */
async function settledGroupWithProofs(): Promise<TestGroup> {
  const g = await setupGroupWithTransfers();
  for (const name of ["Budi", "Carol"]) {
    const s = await transferFrom(g, name);
    await markSettlementPaidHandler(req(name.toLowerCase(), { groupId: g.groupId, settlementId: s.id, proof: jpeg() }));
    await confirmSettlementHandler(req("alice", { groupId: g.groupId, settlementId: s.id }));
  }
  expect((await proofsCol(g.groupId).get()).size).toBe(2);
  return g;
}

/** Bukti yang tertinggal (mis. server mati di tengah penghapusan), ditulis langsung lewat Admin SDK. */
async function leftoverProof(groupId: string, settlementId: string) {
  await settlementProofRef(groupId, settlementId).set({
    data: JPEG,
    mimeType: "image/jpeg",
    size: JPEG.length,
    uploadedBy: "budi",
    uploadedByMember: "m",
    uploadedAt: Timestamp.now(),
  });
  await settlementsCol(groupId).doc(settlementId).update({ hasProof: true });
}

describe("tutup grup menghapus foto bukti bayar", () => {
  it("semua bukti terhapus dan hasProof direset, tetapi transfer & transaksi tetap tercatat", async () => {
    const g = await settledGroupWithProofs();
    const transactionsBefore = (await transactionsCol(g.groupId).get()).size;

    await closeGroupHandler(req("alice", { groupId: g.groupId }));

    expect((await proofsCol(g.groupId).get()).empty).toBe(true);
    const settlements = await readSettlements(g.groupId);
    expect(settlements).toHaveLength(2);
    expect(settlements.every((s) => s.status === "paid" && s.hasProof === false)).toBe(true);
    expect((await transactionsCol(g.groupId).get()).size).toBe(transactionsBefore);
    expect(await readGroup(g.groupId)).toMatchObject({ status: "closed", proofsPurged: true });
  });

  it("setelah ditutup, bukti tidak bisa dilampirkan lagi (database tidak terisi ulang)", async () => {
    const g = await settledGroupWithProofs();
    await closeGroupHandler(req("alice", { groupId: g.groupId }));
    const s = await transferFrom(g, "Budi");

    await expectCode(attachSettlementProofHandler(req("budi", { groupId: g.groupId, settlementId: s.id, proof: jpeg() })), "failed-precondition");
    expect((await settlementProofRef(g.groupId, s.id).get()).exists).toBe(false);
  });

  it("penghapusan dikerjakan per batch sampai habis", async () => {
    const g = await settledGroupWithProofs();
    expect(await purgeGroupProofs(g.groupId, 1)).toBe(2);
    expect((await proofsCol(g.groupId).get()).empty).toBe(true);
  });
});

describe("cron melanjutkan penghapusan yang terputus", () => {
  it("grup tertutup yang masih punya bukti dibersihkan; grup terbuka tidak disentuh", async () => {
    const closed = await settledGroupWithProofs();
    await closeGroupHandler(req("alice", { groupId: closed.groupId }));
    // Simulasi: server mati setelah grup ditutup tetapi sebelum bukti terhapus.
    const s = await transferFrom(closed, "Budi");
    await leftoverProof(closed.groupId, s.id);
    await groupRef(closed.groupId).update({ proofsPurged: false });

    const open = await setupGroupWithTransfers();
    const openTransfer = await transferFrom(open, "Budi");
    await markSettlementPaidHandler(req("budi", { groupId: open.groupId, settlementId: openTransfer.id, proof: jpeg() }));

    const result = await purgeClosedGroupProofs();

    expect(result).toEqual({ groups: 1, proofs: 1 });
    expect((await proofsCol(closed.groupId).get()).empty).toBe(true);
    expect(await transferFrom(closed, "Budi")).toMatchObject({ hasProof: false });
    expect(await readGroup(closed.groupId)).toMatchObject({ proofsPurged: true });
    expect((await settlementProofRef(open.groupId, openTransfer.id).get()).exists).toBe(true);
  });
});
