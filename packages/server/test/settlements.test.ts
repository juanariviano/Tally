import { describe, expect, it } from "vitest";
import { closeGroupHandler } from "../src/handlers/groups";
import { addTransactionHandler, deleteTransactionHandler } from "../src/handlers/transactions";
import {
  confirmSettlementHandler,
  markSettlementPaidHandler,
  reopenSettlementHandler,
  settleUpHandler,
} from "../src/handlers/settlements";
import {
  expectCode,
  expectPendingCountConsistent,
  expectSummaryMatchesTransactions,
  joinAs,
  readGroup,
  readSettlements,
  readSummaryDoc,
  req,
  rid,
  setupGroup,
  type TestGroup,
} from "./helpers";

async function addEqual(g: TestGroup, uid: string, payer: string, names: string[], total: number) {
  return addTransactionHandler(
    req(uid, {
      groupId: g.groupId,
      clientRequestId: rid(),
      title: "Patungan",
      total,
      payers: [{ memberId: g.ids[payer]!, amount: total }],
      split: { mode: "equal", memberIds: names.map((n) => g.ids[n]!) },
    }),
  );
}

async function settle(g: TestGroup, uid = "alice") {
  const summary = await readSummaryDoc(g.groupId);
  return settleUpHandler(req(uid, { groupId: g.groupId, clientRequestId: rid(), expectedSummaryVersion: summary.version }));
}

describe("settle up, tandai lunas, buka ulang, tutup grup", () => {
  it("settle up membuat transfer greedy, mengosongkan saldo putaran, dan menjaga pendingCount", async () => {
    const g = await setupGroup("alice", []);
    await joinAs(g, "budi", "Budi");
    await joinAs(g, "carol", "Carol");
    await addEqual(g, "alice", "Alice", ["Alice", "Budi", "Carol"], 90_000);
    await addEqual(g, "budi", "Budi", ["Budi", "Carol"], 20_000);

    const result = await settle(g);
    expect(result.transferCount).toBe(2);
    const settlements = await readSettlements(g.groupId);
    expect(settlements.map((s) => [s.fromMember, s.toMember, s.amount]).sort()).toEqual(
      [
        [g.ids["Carol"], g.ids["Alice"], 40_000],
        [g.ids["Budi"], g.ids["Alice"], 20_000],
      ].sort(),
    );
    expect((await readSummaryDoc(g.groupId)).balances).toEqual({});
    await expectPendingCountConsistent(g.groupId);
    await expectSummaryMatchesTransactions(g.groupId);

    // Transaksi baru setelah settle up masuk putaran berikutnya.
    const next = await addEqual(g, "carol", "Carol", ["Alice", "Carol"], 10_000);
    expect(next.seq).toBe(3);
    expect((await readSummaryDoc(g.groupId)).balances).toEqual({ [g.ids["Carol"]!]: 5_000, [g.ids["Alice"]!]: -5_000 });
  });

  it("settle up ditolak bila summary berubah sejak pratinjau, atau tidak ada saldo", async () => {
    const g = await setupGroup("alice", ["Budi"]);
    await addEqual(g, "alice", "Alice", ["Alice", "Budi"], 50_000);
    const stale = (await readSummaryDoc(g.groupId)).version;
    await addEqual(g, "alice", "Alice", ["Alice", "Budi"], 10_000);
    await expectCode(
      settleUpHandler(req("alice", { groupId: g.groupId, clientRequestId: rid(), expectedSummaryVersion: stale })),
      "failed-precondition",
    );
    await settle(g);
    await expectCode(settle(g), "failed-precondition"); // tidak ada lagi yang perlu di-settle
  });

  it("settle up idempoten lewat clientRequestId", async () => {
    const g = await setupGroup("alice", ["Budi"]);
    await addEqual(g, "alice", "Alice", ["Alice", "Budi"], 50_000);
    const summary = await readSummaryDoc(g.groupId);
    const input = { groupId: g.groupId, clientRequestId: rid(), expectedSummaryVersion: summary.version };
    const first = await settleUpHandler(req("alice", input));
    const second = await settleUpHandler(req("alice", input));
    expect(second).toEqual({ ...first, duplicate: true });
    expect((await readSettlements(g.groupId)).length).toBe(1);
  });

  it("lunas oleh penerima, buka ulang hanya oleh penerima, pendingCount selalu konsisten", async () => {
    const g = await setupGroup("alice", []);
    await joinAs(g, "budi", "Budi");
    await addEqual(g, "alice", "Alice", ["Alice", "Budi"], 80_000);
    await settle(g);
    const [s] = await readSettlements(g.groupId);

    await markSettlementPaidHandler(req("alice", { groupId: g.groupId, settlementId: s!.id, note: "Sudah masuk BCA" }));
    await expectPendingCountConsistent(g.groupId);
    // Menandai lunas dua kali aman.
    await expect(markSettlementPaidHandler(req("budi", { groupId: g.groupId, settlementId: s!.id }))).resolves.toMatchObject({
      alreadyPaid: true,
    });
    await expectPendingCountConsistent(g.groupId);

    // Pembayar (Budi) tidak boleh membuka ulang; penerima (Alice) boleh, dengan catatan.
    await expectCode(
      reopenSettlementHandler(req("budi", { groupId: g.groupId, settlementId: s!.id, note: "salah" })),
      "permission-denied",
    );
    await reopenSettlementHandler(req("alice", { groupId: g.groupId, settlementId: s!.id, note: "Belum masuk ternyata" }));
    expect((await readGroup(g.groupId)).pendingCount).toBe(1);
    await expectPendingCountConsistent(g.groupId);
  });

  it("grup tidak bisa ditutup selama ada transfer pending atau saldo belum di-settle", async () => {
    const g = await setupGroup("alice", []);
    await joinAs(g, "budi", "Budi");
    const tx = await addEqual(g, "alice", "Alice", ["Alice", "Budi"], 40_000);
    await expectCode(closeGroupHandler(req("alice", { groupId: g.groupId })), "failed-precondition"); // saldo belum di-settle

    await settle(g);
    await expectCode(closeGroupHandler(req("alice", { groupId: g.groupId })), "failed-precondition"); // transfer pending

    const [s] = await readSettlements(g.groupId);
    // Klaim Budi saja belum cukup: penerima belum mengonfirmasi (aturan produk 2).
    await markSettlementPaidHandler(req("budi", { groupId: g.groupId, settlementId: s!.id }));
    await expectCode(closeGroupHandler(req("alice", { groupId: g.groupId })), "failed-precondition");
    await confirmSettlementHandler(req("alice", { groupId: g.groupId, settlementId: s!.id }));
    await closeGroupHandler(req("alice", { groupId: g.groupId }));
    expect((await readGroup(g.groupId)).status).toBe("closed");
    await expectPendingCountConsistent(g.groupId);

    // Setelah ditutup: tidak bisa buka ulang transfer dan tidak bisa hapus transaksi.
    await expectCode(
      reopenSettlementHandler(req("alice", { groupId: g.groupId, settlementId: s!.id, note: "eh" })),
      "failed-precondition",
    );
    await expectCode(
      deleteTransactionHandler(req("alice", { groupId: g.groupId, transactionId: tx.transactionId })),
      "failed-precondition",
    );
  });
});
