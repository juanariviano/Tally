/**
 * Tes otorisasi API memakai dua grup dengan anggota dan peran yang berbeda.
 *   alice → admin grup A, bob → admin grup B, carol → anggota biasa grup A.
 */
import { describe, expect, it } from "vitest";
import { Timestamp } from "firebase-admin/firestore";
import { closeGroupHandler, createGroupHandler } from "../src/handlers/groups";
import { createInviteHandler, joinGroupHandler, revokeInviteHandler } from "../src/handlers/invites";
import { updateMemberHandler } from "../src/handlers/members";
import { addTransactionHandler, deleteTransactionHandler, updateTransactionHandler } from "../src/handlers/transactions";
import { markSettlementPaidHandler, settleUpHandler } from "../src/handlers/settlements";
import { invitesCol, membersCol, transactionsCol } from "../src/lib/refs";
import { expectCode, joinAs, readSettlements, readSummaryDoc, req, rid, setupGroup, type TestGroup } from "./helpers";

function equalTx(group: TestGroup, payer: string, names: string[], total = 90_000) {
  return {
    groupId: group.groupId,
    clientRequestId: rid(),
    title: "Makan malam",
    total,
    payers: [{ memberId: group.ids[payer]!, amount: total }],
    split: { mode: "equal", memberIds: names.map((n) => group.ids[n]!) },
  };
}

describe("otorisasi Cloud Functions", () => {
  it("menolak panggilan tanpa login", async () => {
    await expectCode(createGroupHandler(req(null, { clientRequestId: rid(), name: "X", displayName: "X" })), "unauthenticated");
    const a = await setupGroup("alice");
    await expectCode(addTransactionHandler(req(null, equalTx(a, "Alice", ["Alice"]))), "unauthenticated");
  });

  it("pengguna A tidak bisa menambah/mengubah/menghapus transaksi di grup B", async () => {
    const a = await setupGroup("alice", ["Budi"]);
    const b = await setupGroup("bob", ["Dodi"]);
    const { clientRequestId: _unused, ...txB } = equalTx(b, "Bob", ["Bob", "Dodi"]);
    const created = await addTransactionHandler(req("bob", { ...txB, clientRequestId: rid() }));

    await expectCode(addTransactionHandler(req("alice", equalTx(b, "Bob", ["Bob"]))), "permission-denied");
    await expectCode(
      updateTransactionHandler(
        req("alice", { ...txB, transactionId: created.transactionId, expectedVersion: 1, title: "Diubah" }),
      ),
      "permission-denied",
    );
    await expectCode(
      deleteTransactionHandler(req("alice", { groupId: b.groupId, transactionId: created.transactionId })),
      "permission-denied",
    );
    // Grup A tidak tersentuh, grup B tetap satu transaksi.
    expect((await transactionsCol(b.groupId).get()).size).toBe(1);
    expect((await transactionsCol(a.groupId).get()).size).toBe(0);
  });

  it("menolak ID anggota milik grup lain pada payer atau split", async () => {
    const a = await setupGroup("alice", ["Budi"]);
    const b = await setupGroup("bob", ["Dodi"]);
    const foreign = b.ids["Dodi"]!; // ID anggota yang valid, tetapi milik grup B
    await expectCode(
      addTransactionHandler(req("alice", { ...equalTx(a, "Alice", ["Alice"]), payers: [{ memberId: foreign, amount: 90_000 }] })),
      "invalid-argument",
    );
    await expectCode(
      addTransactionHandler(req("alice", { ...equalTx(a, "Alice", ["Alice"]), split: { mode: "specific", memberId: foreign } })),
      "invalid-argument",
    );
    expect((await readSummaryDoc(a.groupId)).balances).toEqual({});
  });

  it("anggota biasa tidak bisa settle up, mengundang, mencabut undangan, atau menutup grup", async () => {
    const a = await setupGroup("alice", ["Budi"]);
    await joinAs(a, "carol", "Carol");
    await addTransactionHandler(req("alice", equalTx(a, "Alice", ["Alice", "Carol"])));
    const summary = await readSummaryDoc(a.groupId);

    await expectCode(
      settleUpHandler(req("carol", { groupId: a.groupId, clientRequestId: rid(), expectedSummaryVersion: summary.version })),
      "permission-denied",
    );
    await expectCode(createInviteHandler(req("carol", { groupId: a.groupId })), "permission-denied");
    const invite = await createInviteHandler(req("alice", { groupId: a.groupId }));
    await expectCode(revokeInviteHandler(req("carol", { groupId: a.groupId, inviteId: invite.inviteId })), "permission-denied");
    await expectCode(closeGroupHandler(req("carol", { groupId: a.groupId })), "permission-denied");
  });

  it("transaksi di grup closed ditolak", async () => {
    const a = await setupGroup("alice", ["Budi"]);
    await closeGroupHandler(req("alice", { groupId: a.groupId }));
    await expectCode(addTransactionHandler(req("alice", equalTx(a, "Alice", ["Alice", "Budi"]))), "failed-precondition");
  });

  it("token undangan kedaluwarsa atau dicabut ditolak", async () => {
    const a = await setupGroup("alice");
    const expired = await createInviteHandler(req("alice", { groupId: a.groupId }));
    await invitesCol(a.groupId).doc(expired.inviteId).update({ expiresAt: Timestamp.fromMillis(Date.now() - 1_000) });
    await expectCode(joinGroupHandler(req("tamu1", { token: expired.token, displayName: "Tamu" }, { anonymous: true })), "not-found");

    const revoked = await createInviteHandler(req("alice", { groupId: a.groupId }));
    await revokeInviteHandler(req("alice", { groupId: a.groupId, inviteId: revoked.inviteId }));
    await expectCode(joinGroupHandler(req("tamu2", { token: revoked.token, displayName: "Tamu" }, { anonymous: true })), "not-found");

    // Token acak yang tidak pernah dibuat juga ditolak.
    await expectCode(joinGroupHandler(req("tamu3", { token: "x".repeat(43), displayName: "Tamu" }, { anonymous: true })), "not-found");
  });

  it("tamu anonim bisa bergabung hanya lewat token valid dan hanya ke grup pemilik token", async () => {
    const a = await setupGroup("alice");
    const b = await setupGroup("bob");
    const inviteA = await createInviteHandler(req("alice", { groupId: a.groupId }));
    const joined = await joinGroupHandler(req("tamu", { token: inviteA.token, displayName: "Tamu" }, { anonymous: true }));
    expect(joined.groupId).toBe(a.groupId);
    // Tamu bukan anggota grup B dan tidak bisa menulis ke sana.
    await expectCode(
      addTransactionHandler(req("tamu", equalTx(b, "Bob", ["Bob"]), { anonymous: true })),
      "permission-denied",
    );
    // Bergabung dua kali dengan token yang sama tidak menggandakan anggota.
    const again = await joinGroupHandler(req("tamu", { token: inviteA.token, displayName: "Tamu" }, { anonymous: true }));
    expect(again).toMatchObject({ groupId: a.groupId, memberId: joined.memberId, alreadyMember: true });
  });

  it("akun tamu tidak bisa membuat grup (akun anonim bisa hilang)", async () => {
    await expectCode(
      createGroupHandler(req("tamu", { clientRequestId: rid(), name: "Grup", displayName: "Tamu" }, { anonymous: true })),
      "permission-denied",
    );
  });

  it("nomor WhatsApp grup hanya bisa ditambahkan atau dihapus oleh pemiliknya", async () => {
    const group = await setupGroup("alice", ["Citra"]);
    const budi = await joinAs(group, "budi", "Budi");
    const input = { groupId: group.groupId, memberId: budi.memberId, whatsAppPhone: "0812 3456-7890" };
    const memberRef = membersCol(group.groupId).doc(budi.memberId);

    await expectCode(updateMemberHandler(req("alice", input)), "permission-denied");
    await expectCode(updateMemberHandler(req("alice", { ...input, memberId: group.ids["Citra"] })), "permission-denied");
    await expectCode(updateMemberHandler(req("budi", { ...input, whatsAppPhone: "0812?text=lain" })), "invalid-argument");
    await updateMemberHandler(req("budi", input));
    expect((await memberRef.get()).get("whatsAppPhone")).toBe("6281234567890");
    await updateMemberHandler(req("budi", { ...input, whatsAppPhone: null }));
    expect((await memberRef.get()).get("whatsAppPhone")).toBeNull();
  });

  it("hanya pembayar atau penerima yang bisa menandai transfer lunas", async () => {
    const a = await setupGroup("alice", []);
    await joinAs(a, "budi", "Budi");
    await joinAs(a, "carol", "Carol");
    // Alice membayar 90.000 untuk bertiga → Budi & Carol masing-masing berutang 30.000 ke Alice.
    await addTransactionHandler(req("alice", equalTx(a, "Alice", ["Alice", "Budi", "Carol"])));
    const summary = await readSummaryDoc(a.groupId);
    await settleUpHandler(req("alice", { groupId: a.groupId, clientRequestId: rid(), expectedSummaryVersion: summary.version }));
    const fromBudi = (await readSettlements(a.groupId)).find((s) => s.fromMember === a.ids["Budi"])!;

    // Carol bukan pihak transfer Budi → Alice.
    await expectCode(
      markSettlementPaidHandler(req("carol", { groupId: a.groupId, settlementId: fromBudi.id })),
      "permission-denied",
    );
    // Budi (yang berutang) boleh mengklaim; statusnya menunggu konfirmasi Alice.
    await expect(markSettlementPaidHandler(req("budi", { groupId: a.groupId, settlementId: fromBudi.id }))).resolves.toMatchObject({
      ok: true,
      status: "claimed",
    });
  });
});
