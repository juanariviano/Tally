import { describe, expect, it } from "vitest";
import type { Timestamp } from "firebase-admin/firestore";
import type { TransactionDoc } from "@tally/core";
import { addTransactionHandler, deleteTransactionHandler, updateTransactionHandler } from "../src/handlers/transactions";
import { settleUpHandler } from "../src/handlers/settlements";
import { historyCol, transactionsCol } from "../src/lib/refs";
import {
  expectCode,
  expectSummaryMatchesTransactions,
  joinAs,
  readSummaryDoc,
  req,
  rid,
  setupGroup,
} from "./helpers";

describe("addTransaction / updateTransaction / deleteTransaction", () => {
  it("menyimpan transaksi + memperbarui summary di transaksi Firestore yang sama", async () => {
    const g = await setupGroup("alice", ["Budi", "Citra"]);
    const result = await addTransactionHandler(
      req("alice", {
        groupId: g.groupId,
        clientRequestId: rid(),
        title: "Makan malam",
        total: 288_750,
        payers: [{ memberId: g.ids["Alice"]!, amount: 288_750 }],
        split: {
          mode: "itemized",
          items: [
            { name: "Nasi goreng", price: 45_000, memberIds: [g.ids["Budi"]!] },
            { name: "Sisanya", price: 205_000, memberIds: [g.ids["Alice"]!, g.ids["Citra"]!] },
          ],
        },
      }),
    );
    expect(result).toMatchObject({ seq: 1, duplicate: false });

    const tx = (await transactionsCol(g.groupId).doc(result.transactionId).get()).data() as TransactionDoc<Timestamp>;
    expect(tx.splits.reduce((s, x) => s + x.amount, 0)).toBe(288_750);
    expect(tx.splits.find((s) => s.memberId === g.ids["Budi"])?.amount).toBe(51_975);
    expect(tx.createdBy).toBe("alice");
    await expectSummaryMatchesTransactions(g.groupId);
  });

  it("idempoten: clientRequestId yang sama tidak menggandakan transaksi maupun saldo", async () => {
    const g = await setupGroup("alice", ["Budi"]);
    const input = {
      groupId: g.groupId,
      clientRequestId: rid(),
      title: "Bensin",
      total: 100_000,
      payers: [{ memberId: g.ids["Alice"]!, amount: 100_000 }],
      split: { mode: "equal", memberIds: [g.ids["Alice"]!, g.ids["Budi"]!] },
    };
    const first = await addTransactionHandler(req("alice", input));
    const second = await addTransactionHandler(req("alice", input));
    expect(second).toEqual({ ...first, duplicate: true });
    expect((await transactionsCol(g.groupId).get()).size).toBe(1);
    expect((await readSummaryDoc(g.groupId)).balances).toEqual({ [g.ids["Alice"]!]: 50_000, [g.ids["Budi"]!]: -50_000 });
  });

  it("ubah dan hapus memperbarui summary dan mencatat riwayat", async () => {
    const g = await setupGroup("alice", ["Budi"]);
    const base = {
      groupId: g.groupId,
      title: "Sewa vila",
      total: 1_000_000,
      payers: [{ memberId: g.ids["Alice"]!, amount: 1_000_000 }],
      split: { mode: "equal", memberIds: [g.ids["Alice"]!, g.ids["Budi"]!] },
    };
    const { transactionId } = await addTransactionHandler(req("alice", { ...base, clientRequestId: rid() }));
    const updated = await updateTransactionHandler(
      req("alice", { ...base, transactionId, expectedVersion: 1, total: 1_500_000, payers: [{ memberId: g.ids["Alice"]!, amount: 1_500_000 }] }),
    );
    expect(updated.version).toBe(2);
    await expectSummaryMatchesTransactions(g.groupId);

    // Versi lama ditolak (ada yang mengubah lebih dulu).
    await expectCode(
      updateTransactionHandler(req("alice", { ...base, transactionId, expectedVersion: 1 })),
      "failed-precondition",
    );

    await deleteTransactionHandler(req("alice", { groupId: g.groupId, transactionId, reason: "Dobel" }));
    expect((await readSummaryDoc(g.groupId)).balances).toEqual({});
    const history = await historyCol(g.groupId, transactionId).get();
    expect(history.docs.map((d) => d.get("action")).sort()).toEqual(["delete", "update"]);
    // Hapus dua kali aman (idempoten).
    await expect(deleteTransactionHandler(req("alice", { groupId: g.groupId, transactionId }))).resolves.toMatchObject({
      alreadyDeleted: true,
    });
  });

  it("hanya pembuat atau admin yang bisa mengubah; transaksi yang sudah di-settle terkunci", async () => {
    const g = await setupGroup("alice", []);
    await joinAs(g, "budi", "Budi");
    await joinAs(g, "carol", "Carol");
    const input = {
      groupId: g.groupId,
      title: "Tiket",
      total: 60_000,
      payers: [{ memberId: g.ids["Budi"]!, amount: 60_000 }],
      split: { mode: "equal", memberIds: [g.ids["Budi"]!, g.ids["Carol"]!] },
    };
    const { transactionId } = await addTransactionHandler(req("budi", { ...input, clientRequestId: rid() }));

    // Carol bukan pembuat dan bukan admin: tidak boleh mengubah MAUPUN menghapus.
    await expectCode(
      updateTransactionHandler(req("carol", { ...input, transactionId, expectedVersion: 1, title: "Tiket kereta" })),
      "permission-denied",
    );
    await expectCode(deleteTransactionHandler(req("carol", { groupId: g.groupId, transactionId })), "permission-denied");
    // Admin boleh.
    await updateTransactionHandler(req("alice", { ...input, transactionId, expectedVersion: 1, title: "Tiket kereta" }));

    const summary = await readSummaryDoc(g.groupId);
    await settleUpHandler(req("alice", { groupId: g.groupId, clientRequestId: rid(), expectedSummaryVersion: summary.version }));
    await expectCode(
      updateTransactionHandler(req("budi", { ...input, transactionId, expectedVersion: 2, title: "Lagi" })),
      "failed-precondition",
    );
    await expectCode(deleteTransactionHandler(req("budi", { groupId: g.groupId, transactionId })), "failed-precondition");
  });

  it("menolak total desimal/negatif dan field asing dari klien", async () => {
    const g = await setupGroup("alice", ["Budi"]);
    const input = {
      groupId: g.groupId,
      clientRequestId: rid(),
      title: "Kopi",
      total: 25_000.5,
      payers: [{ memberId: g.ids["Alice"]!, amount: 25_000.5 }],
      split: { mode: "self" },
    };
    await expectCode(addTransactionHandler(req("alice", input)), "invalid-argument");
    await expectCode(
      addTransactionHandler(req("alice", { ...input, total: 25_000, payers: [{ memberId: g.ids["Alice"]!, amount: 25_000 }], createdBy: "orang-lain" })),
      "invalid-argument",
    );
  });
});
