/**
 * Aturan produk 2 (diputuskan Juan 2026-10-29): yang berutang mengklaim "sudah transfer", penerima
 * mengonfirmasi (lunas) atau menolak dengan alasan. Penerima boleh langsung menandai diterima.
 * Admin mewakili penerima HANYA bila penerima belum punya akun.
 */
import { describe, expect, it } from "vitest";
import { addMemberHandler } from "../src/handlers/members";
import { addTransactionHandler } from "../src/handlers/transactions";
import {
  confirmSettlementHandler,
  markSettlementPaidHandler,
  rejectSettlementHandler,
  settleUpHandler,
} from "../src/handlers/settlements";
import {
  expectCode,
  expectPendingCountConsistent,
  joinAs,
  readGroup,
  readSettlements,
  readSummaryDoc,
  req,
  rid,
  setupGroup,
  type TestGroup,
} from "./helpers";

/** Alice (admin) membayar 60.000 dibagi Alice & Budi → satu transfer Budi → Alice 30.000; Carol anggota biasa. */
async function budiOwesAlice() {
  const g = await setupGroup("alice", []);
  await joinAs(g, "budi", "Budi");
  await joinAs(g, "carol", "Carol");
  await addTransactionHandler(
    req("alice", {
      groupId: g.groupId,
      clientRequestId: rid(),
      title: "Makan",
      total: 60_000,
      payers: [{ memberId: g.ids["Alice"]!, amount: 60_000 }],
      split: { mode: "equal", memberIds: [g.ids["Alice"]!, g.ids["Budi"]!] },
    }),
  );
  await settle(g);
  const [s] = await readSettlements(g.groupId);
  return { g, id: s!.id };
}

async function settle(g: TestGroup) {
  const summary = await readSummaryDoc(g.groupId);
  await settleUpHandler(req("alice", { groupId: g.groupId, clientRequestId: rid(), expectedSummaryVersion: summary.version }));
}

const status = async (g: TestGroup, id: string) => (await readSettlements(g.groupId)).find((s) => s.id === id)!;

describe("klaim → konfirmasi / tolak", () => {
  it("klaim yang berutang menunggu konfirmasi; pendingCount tetap; konfirmasi penerima → lunas", async () => {
    const { g, id } = await budiOwesAlice();

    await expect(markSettlementPaidHandler(req("budi", { groupId: g.groupId, settlementId: id, note: "via BCA" }))).resolves.toEqual({
      ok: true,
      status: "claimed",
      alreadyPaid: false,
    });
    expect(await status(g, id)).toMatchObject({ status: "claimed", claimedByMember: g.ids["Budi"], note: "via BCA", nextReminderAt: null });
    expect((await readGroup(g.groupId)).pendingCount).toBe(1);

    await confirmSettlementHandler(req("alice", { groupId: g.groupId, settlementId: id }));
    expect(await status(g, id)).toMatchObject({ status: "paid", markedByMember: g.ids["Alice"], confirmedByAdmin: false });
    expect((await readGroup(g.groupId)).pendingCount).toBe(0);
    await expectPendingCountConsistent(g.groupId);
  });

  it("penolakan wajib beralasan, kembali belum lunas, dan yang berutang bisa mengklaim lagi", async () => {
    const { g, id } = await budiOwesAlice();
    await markSettlementPaidHandler(req("budi", { groupId: g.groupId, settlementId: id }));

    await expectCode(rejectSettlementHandler(req("alice", { groupId: g.groupId, settlementId: id, note: "  " })), "invalid-argument");
    await rejectSettlementHandler(req("alice", { groupId: g.groupId, settlementId: id, note: "Belum masuk di BCA" }));
    const rejected = await status(g, id);
    expect(rejected).toMatchObject({ status: "pending", rejectNote: "Belum masuk di BCA", rejectedByMember: g.ids["Alice"], claimedAt: null });
    expect(rejected.nextReminderAt).not.toBeNull(); // pengingat ke yang berutang berjalan lagi

    await markSettlementPaidHandler(req("budi", { groupId: g.groupId, settlementId: id }));
    expect((await status(g, id)).status).toBe("claimed");
    await expectPendingCountConsistent(g.groupId);
  });

  it("penerima boleh langsung menandai diterima tanpa klaim (mis. tunai)", async () => {
    const { g, id } = await budiOwesAlice();
    await expect(markSettlementPaidHandler(req("alice", { groupId: g.groupId, settlementId: id }))).resolves.toEqual({
      ok: true,
      status: "paid",
      alreadyPaid: false,
    });
    await expectPendingCountConsistent(g.groupId);
  });

  it("konfirmasi/tolak tanpa klaim ditolak dengan failed-precondition", async () => {
    const { g, id } = await budiOwesAlice();
    await expectCode(confirmSettlementHandler(req("alice", { groupId: g.groupId, settlementId: id })), "failed-precondition");
    await expectCode(rejectSettlementHandler(req("alice", { groupId: g.groupId, settlementId: id, note: "x" })), "failed-precondition");
  });
});

describe("siapa yang boleh mengonfirmasi", () => {
  it("yang berutang tidak bisa mengonfirmasi klaimnya sendiri; anggota lain & admin (penerima punya akun) ditolak", async () => {
    const { g, id } = await budiOwesAlice(); // Alice penerima sekaligus admin; "admin bukan penerima" di test berikutnya
    await markSettlementPaidHandler(req("budi", { groupId: g.groupId, settlementId: id }));
    await expectCode(confirmSettlementHandler(req("budi", { groupId: g.groupId, settlementId: id })), "permission-denied");
    await expectCode(rejectSettlementHandler(req("budi", { groupId: g.groupId, settlementId: id, note: "x" })), "permission-denied");
    await expectCode(confirmSettlementHandler(req("carol", { groupId: g.groupId, settlementId: id })), "permission-denied");
    await expectCode(confirmSettlementHandler(req("orang-luar", { groupId: g.groupId, settlementId: id })), "permission-denied");
    expect((await status(g, id)).status).toBe("claimed");
  });

  it("admin TIDAK bisa mengonfirmasi atas nama penerima yang punya akun", async () => {
    const g = await setupGroup("alice", []);
    await joinAs(g, "budi", "Budi");
    await joinAs(g, "carol", "Carol");
    // Carol membayar, dibagi Budi & Carol → transfer Budi → Carol; Alice admin tetapi bukan pihak transfer.
    await addTransactionHandler(
      req("carol", {
        groupId: g.groupId,
        clientRequestId: rid(),
        title: "Bensin",
        total: 50_000,
        payers: [{ memberId: g.ids["Carol"]!, amount: 50_000 }],
        split: { mode: "equal", memberIds: [g.ids["Budi"]!, g.ids["Carol"]!] },
      }),
    );
    await settle(g);
    const [s] = await readSettlements(g.groupId);
    await markSettlementPaidHandler(req("budi", { groupId: g.groupId, settlementId: s!.id }));

    await expectCode(confirmSettlementHandler(req("alice", { groupId: g.groupId, settlementId: s!.id })), "permission-denied");
    await expectCode(markSettlementPaidHandler(req("alice", { groupId: g.groupId, settlementId: s!.id })), "permission-denied");
    await confirmSettlementHandler(req("carol", { groupId: g.groupId, settlementId: s!.id }));
    expect((await status(g, s!.id)).status).toBe("paid");
  });

  it("penerima belum punya akun → admin mengonfirmasi atas namanya (tercatat confirmedByAdmin)", async () => {
    const g = await setupGroup("alice", []);
    await joinAs(g, "budi", "Budi");
    const { memberId: tesOrg } = await addMemberHandler(req("alice", { groupId: g.groupId, displayName: "Tes Org" }));
    await addTransactionHandler(
      req("budi", {
        groupId: g.groupId,
        clientRequestId: rid(),
        title: "Parkir",
        total: 20_000,
        payers: [{ memberId: tesOrg, amount: 20_000 }],
        split: { mode: "equal", memberIds: [g.ids["Budi"]!, tesOrg] },
      }),
    );
    await settle(g);
    const [s] = await readSettlements(g.groupId);
    expect(s).toMatchObject({ fromMember: g.ids["Budi"], toMember: tesOrg, toUid: null });

    await markSettlementPaidHandler(req("budi", { groupId: g.groupId, settlementId: s!.id }));
    await confirmSettlementHandler(req("alice", { groupId: g.groupId, settlementId: s!.id }));
    expect(await status(g, s!.id)).toMatchObject({ status: "paid", markedByMember: g.ids["Alice"], confirmedByAdmin: true });
    await expectPendingCountConsistent(g.groupId);
  });
});

describe("konkurensi", () => {
  it("konfirmasi dan tolak bersamaan: tepat satu yang menang, pendingCount konsisten", async () => {
    const { g, id } = await budiOwesAlice();
    await markSettlementPaidHandler(req("budi", { groupId: g.groupId, settlementId: id }));

    const results = await Promise.allSettled([
      confirmSettlementHandler(req("alice", { groupId: g.groupId, settlementId: id })),
      rejectSettlementHandler(req("alice", { groupId: g.groupId, settlementId: id, note: "belum masuk" })),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(["paid", "pending"]).toContain((await status(g, id)).status);
    await expectPendingCountConsistent(g.groupId);
  });
});
