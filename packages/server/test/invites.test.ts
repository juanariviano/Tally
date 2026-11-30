import { describe, expect, it } from "vitest";
import { addMemberHandler, updateMemberHandler } from "../src/handlers/members";
import { createInviteHandler, joinGroupHandler, listInvitesHandler, previewInviteHandler } from "../src/handlers/invites";
import { addTransactionHandler } from "../src/handlers/transactions";
import { settleUpHandler } from "../src/handlers/settlements";
import { adminAuth } from "../src/lib/admin";
import { invitesCol } from "../src/lib/refs";
import { expectCode, readGroup, readSettlements, readSummaryDoc, req, rid, setupGroup } from "./helpers";

describe("undangan, klaim nama, dan anggota", () => {
  it("token disimpan sebagai hash; pratinjau tidak butuh login", async () => {
    const g = await setupGroup("alice");
    const invite = await createInviteHandler(req("alice", { groupId: g.groupId }));
    expect(invite.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    const doc = await invitesCol(g.groupId).doc(invite.inviteId).get();
    expect(doc.exists).toBe(true);
    expect(JSON.stringify(doc.data())).not.toContain(invite.token);

    const preview = await previewInviteHandler(req(null, { token: invite.token }));
    expect(preview).toMatchObject({ groupName: "Liburan Bali", inviterName: "Alice", memberName: null, memberCount: 3 });
  });

  it("tautan klaim mengikat nama yang dibuat admin ke akun tamu, sekali pakai", async () => {
    const g = await setupGroup("alice", ["Budi"]);
    const budiId = g.ids["Budi"]!;
    const claim = await createInviteHandler(req("alice", { groupId: g.groupId, memberId: budiId }));
    const olderClaim = await createInviteHandler(req("alice", { groupId: g.groupId, memberId: budiId }));
    const preview = await previewInviteHandler(req(null, { token: claim.token }));
    expect(preview.memberName).toBe("Budi");

    const joined = await joinGroupHandler(req("tamu-budi", { token: claim.token }, { anonymous: true }));
    expect(joined).toMatchObject({ groupId: g.groupId, memberId: budiId, alreadyMember: false });
    expect((await readGroup(g.groupId)).memberUids).toContain("tamu-budi");

    // Sekali pakai.
    await expectCode(joinGroupHandler(req("orang-lain", { token: claim.token }, { anonymous: true })), "not-found");
    await expectCode(previewInviteHandler(req(null, { token: olderClaim.token })), "not-found");
    await expectCode(joinGroupHandler(req("orang-lain", { token: olderClaim.token }, { anonymous: true })), "not-found");
  });

  it("klaim ulang memindahkan keanggotaan ke akun baru (tamu yang kehilangan akun anonim)", async () => {
    const g = await setupGroup("alice", ["Budi"]);
    const budiId = g.ids["Budi"]!;
    const originalGuest = await adminAuth().createUser({ uid: rid() });
    const first = await createInviteHandler(req("alice", { groupId: g.groupId, memberId: budiId }));
    await joinGroupHandler(req(originalGuest.uid, { token: first.token }, { anonymous: true }));

    // Budi berutang ke Alice, lalu kehilangan akun anonimnya.
    await addTransactionHandler(
      req("alice", {
        groupId: g.groupId,
        clientRequestId: rid(),
        title: "Tiket",
        total: 100_000,
        payers: [{ memberId: g.ids["Alice"]!, amount: 100_000 }],
        split: { mode: "specific", memberId: budiId },
      }),
    );
    const summary = await readSummaryDoc(g.groupId);
    await settleUpHandler(req("alice", { groupId: g.groupId, clientRequestId: rid(), expectedSummaryVersion: summary.version }));

    const second = await createInviteHandler(req("alice", { groupId: g.groupId, memberId: budiId }));
    await joinGroupHandler(req("tamu-baru", { token: second.token }, { anonymous: true }));
    const group = await readGroup(g.groupId);
    expect(group.memberUids).toContain("tamu-baru");
    expect(group.memberUids).not.toContain(originalGuest.uid);
    // uid pihak transfer ikut diperbarui (dipakai firestore.rules untuk bukti bayar).
    const [s] = await readSettlements(g.groupId);
    expect(s!.fromUid).toBe("tamu-baru");
  });

  it("mempertahankan keanggotaan bila akun tamu sudah ditautkan ke email", async () => {
    const g = await setupGroup("alice", ["Budi"]);
    const memberId = g.ids["Budi"]!;
    const guest = await adminAuth().createUser({ uid: rid() });
    const groupTarget = { groupId: g.groupId, memberId };
    const first = await createInviteHandler(req("alice", groupTarget));
    await joinGroupHandler(req(guest.uid, { token: first.token }, { anonymous: true }));

    const recovery = await createInviteHandler(req("alice", groupTarget));
    await adminAuth().updateUser(guest.uid, { email: `${guest.uid}@example.com`, password: "demo-test-pass" });

    await expectCode(createInviteHandler(req("alice", groupTarget)), "failed-precondition");
    await expectCode(joinGroupHandler(req("pengguna-baru", { token: recovery.token })), "not-found");
    expect((await readGroup(g.groupId)).memberUids).toEqual(["alice", guest.uid]);
  });

  it("tidak menerbitkan tautan klaim untuk admin", async () => {
    const g = await setupGroup("alice");
    await expectCode(
      createInviteHandler(req("alice", { groupId: g.groupId, memberId: g.ownerMemberId })),
      "failed-precondition",
    );
  });

  it("undangan umum: nama wajib dan tidak boleh sama dengan anggota lain", async () => {
    const g = await setupGroup("alice", ["Budi"]);
    const invite = await createInviteHandler(req("alice", { groupId: g.groupId }));
    await expectCode(joinGroupHandler(req("tamu", { token: invite.token }, { anonymous: true })), "invalid-argument");
    await expectCode(
      joinGroupHandler(req("tamu", { token: invite.token, displayName: "budi" }, { anonymous: true })),
      "already-exists",
    );
    const listed = await listInvitesHandler(req("alice", { groupId: g.groupId }));
    expect(listed.invites).toHaveLength(1);
  });

  it("admin menambah nama teman; peran admin hanya bisa diberikan ke akun yang sudah bergabung", async () => {
    const g = await setupGroup("alice", []);
    const { memberId } = await addMemberHandler(req("alice", { groupId: g.groupId, displayName: "Dewi" }));
    await expectCode(addMemberHandler(req("alice", { groupId: g.groupId, displayName: "dewi" })), "already-exists");
    await expectCode(
      updateMemberHandler(req("alice", { groupId: g.groupId, memberId, role: "admin" })),
      "failed-precondition",
    );
    // Admin boleh mengisi rekening untuk nama yang belum diklaim.
    await updateMemberHandler(
      req("alice", {
        groupId: g.groupId,
        memberId,
        paymentMethods: [{ kind: "ewallet", provider: "GoPay", accountNumber: "0812 3456 7890", accountName: "Dewi" }],
      }),
    );
    // Admin terakhir tidak bisa menurunkan dirinya sendiri.
    await expectCode(
      updateMemberHandler(req("alice", { groupId: g.groupId, memberId: g.ownerMemberId, role: "member" })),
      "failed-precondition",
    );
  });
});
