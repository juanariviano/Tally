/**
 * Konkurensi: Firestore mengulang transaksi bila dokumen yang dibaca berubah, sehingga
 * permintaan bersamaan terserialisasi. Test ini membuktikan hasil akhirnya tetap konsisten.
 */
import { describe, expect, it } from "vitest";
import { closeGroupHandler } from "../src/handlers/groups";
import { addTransactionHandler } from "../src/handlers/transactions";
import { markSettlementPaidHandler, settleUpHandler } from "../src/handlers/settlements";
import { transactionsCol } from "../src/lib/refs";
import {
  expectPendingCountConsistent,
  expectSummaryMatchesTransactions,
  joinAs,
  readGroup,
  readSettlements,
  readSummaryDoc,
  req,
  rid,
  setupGroup,
} from "./helpers";

describe("konkurensi", () => {
  it("10 transaksi bersamaan: semua tersimpan dengan seq unik dan summary tetap benar", async () => {
    const g = await setupGroup("alice", ["Budi", "Citra"]);
    const ids = Object.values(g.ids);
    await Promise.all(
      Array.from({ length: 10 }, (_, i) =>
        addTransactionHandler(
          req("alice", {
            groupId: g.groupId,
            clientRequestId: rid(),
            title: `Item ${i}`,
            total: 10_001 + i,
            payers: [{ memberId: ids[i % ids.length]!, amount: 10_001 + i }],
            split: { mode: "equal", memberIds: ids },
          }),
        ),
      ),
    );
    const snap = await transactionsCol(g.groupId).get();
    expect(snap.size).toBe(10);
    expect(new Set(snap.docs.map((d) => d.get("seq"))).size).toBe(10);
    expect((await readSummaryDoc(g.groupId)).txSeq).toBe(10);
    await expectSummaryMatchesTransactions(g.groupId);
  });

  it("dua permintaan tutup grup bersamaan saat ada transfer pending: keduanya ditolak", async () => {
    const g = await setupGroup("alice", []);
    await joinAs(g, "budi", "Budi");
    await addTransactionHandler(
      req("alice", {
        groupId: g.groupId,
        clientRequestId: rid(),
        title: "Hotel",
        total: 500_000,
        payers: [{ memberId: g.ids["Alice"]!, amount: 500_000 }],
        split: { mode: "equal", memberIds: [g.ids["Alice"]!, g.ids["Budi"]!] },
      }),
    );
    const summary = await readSummaryDoc(g.groupId);
    await settleUpHandler(req("alice", { groupId: g.groupId, clientRequestId: rid(), expectedSummaryVersion: summary.version }));

    const results = await Promise.allSettled([
      closeGroupHandler(req("alice", { groupId: g.groupId })),
      closeGroupHandler(req("alice", { groupId: g.groupId })),
    ]);
    expect(results.every((r) => r.status === "rejected")).toBe(true);
    expect((await readGroup(g.groupId)).status).toBe("open");
  });

  it("tandai lunas & tutup grup bersamaan: tidak pernah ada grup closed dengan transfer pending", async () => {
    const g = await setupGroup("alice", []);
    await joinAs(g, "budi", "Budi");
    await addTransactionHandler(
      req("alice", {
        groupId: g.groupId,
        clientRequestId: rid(),
        title: "Hotel",
        total: 500_000,
        payers: [{ memberId: g.ids["Alice"]!, amount: 500_000 }],
        split: { mode: "equal", memberIds: [g.ids["Alice"]!, g.ids["Budi"]!] },
      }),
    );
    const summary = await readSummaryDoc(g.groupId);
    await settleUpHandler(req("alice", { groupId: g.groupId, clientRequestId: rid(), expectedSummaryVersion: summary.version }));
    const [s] = await readSettlements(g.groupId);

    const [, closeA, closeB] = await Promise.allSettled([
      markSettlementPaidHandler(req("budi", { groupId: g.groupId, settlementId: s!.id })),
      closeGroupHandler(req("alice", { groupId: g.groupId })),
      closeGroupHandler(req("alice", { groupId: g.groupId })),
    ]);
    // Paling banyak satu penutupan yang berhasil.
    expect([closeA, closeB].filter((r) => r.status === "fulfilled").length).toBeLessThanOrEqual(1);
    await expectPendingCountConsistent(g.groupId);
  });
});
