import { describe, expect, it, vi } from "vitest";
import { closeGroupHandler, createGroupHandler, deleteGroupHandler } from "../src/handlers/groups";
import { deletedGroupsCol, groupRef, historyCol, invitesCol, transactionsCol, userRef } from "../src/lib/refs";
import { purgeDeletedGroups } from "../src/services/groups";
import { db, expectCode, joinAs, req, setupGroup } from "./helpers";

describe("deleteGroup", () => {
  it("menolak grup aktif dan membatasi penghapusan grup tertutup ke admin", async () => {
    const testGroup = await setupGroup();
    const { groupId } = testGroup;
    const group = { groupId };

    await expect(deleteGroupHandler(req("alice", group))).rejects.toMatchObject({
      code: "failed-precondition",
      message: "Grup hanya bisa dihapus setelah ditutup.",
    });
    expect((await groupRef(groupId).get()).exists).toBe(true);

    await joinAs(testGroup, "carol", "Carol");
    await closeGroupHandler(req("alice", group));
    await expectCode(deleteGroupHandler(req(null, group)), "unauthenticated");
    await expectCode(deleteGroupHandler(req("bob", group)), "permission-denied");
    await expectCode(deleteGroupHandler(req("carol", group)), "permission-denied");
    expect((await groupRef(groupId).get()).exists).toBe(true);
  });

  it("menghapus riwayat dan undangan tanpa menghapus profil anggota atau grup lain", async () => {
    const { groupId } = await setupGroup();
    const other = await setupGroup();
    await closeGroupHandler(req("alice", { groupId }));

    await transactionsCol(groupId).doc("tx").set({ title: "Contoh transaksi" });
    await historyCol(groupId, "tx").doc("h1").set({ version: 1 });
    await invitesCol(groupId).doc("invite").set({ revoked: true });

    await expect(deleteGroupHandler(req("alice", { groupId }))).resolves.toEqual({ ok: true });
    const group = groupRef(groupId);
    expect((await group.get()).exists).toBe(false);
    expect(await group.listCollections()).toEqual([]);
    expect((await userRef("alice").get()).exists).toBe(true);
    expect((await groupRef(other.groupId).get()).exists).toBe(true);
    await expectCode(createGroupHandler(req("alice", {
      clientRequestId: groupId, name: "Liburan Bali", displayName: "Alice", friendNames: [],
    })), "already-exists");
  });

  it("mencabut akses dan mencatat pembersihan untuk diulang bila penghapusan subkoleksi gagal", async () => {
    const { groupId } = await setupGroup();
    await closeGroupHandler(req("alice", { groupId }));

    const recursiveDelete = vi.spyOn(db(), "recursiveDelete").mockRejectedValueOnce(new Error("gangguan sementara"));
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    try {
      await expect(deleteGroupHandler(req("alice", { groupId }))).resolves.toEqual({ ok: true });
    } finally {
      recursiveDelete.mockRestore();
      log.mockRestore();
    }

    expect((await groupRef(groupId).get()).exists).toBe(false);
    expect((await deletedGroupsCol().doc(groupId).get()).get("needsCleanup")).toBe(true);
    await expect(purgeDeletedGroups()).resolves.toEqual({ cleaned: 1 });
    expect(await groupRef(groupId).listCollections()).toEqual([]);
    expect((await deletedGroupsCol().doc(groupId).get()).get("needsCleanup")).toBe(false);
  });
});
