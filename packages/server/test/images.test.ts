/**
 * Foto tanpa Cloud Storage (ADR 0009): bukti bayar di settlementProofs/{id}, foto struk hanya
 * dibaca lalu dibuang. Berjalan di emulator, lewat handler yang sama dengan produksi.
 */
import { describe, expect, it, vi } from "vitest";
import type { AiReceipt } from "@tally/core";
import { closeGroupHandler } from "../src/handlers/groups";
import { attachSettlementProofHandler, markSettlementPaidHandler } from "../src/handlers/settlements";
import type { ReceiptReader } from "../src/ai/reader";
import { settlementProofRef } from "../src/lib/refs";
import { scanReceipt } from "../src/services/receipts";
import {
  expectCode,
  expectPendingCountConsistent,
  jpeg,
  JPEG,
  req,
  setupGroup,
  setupGroupWithTransfers as groupWithTransfers,
  transferFrom,
} from "./helpers";

describe("bukti bayar di Firestore", () => {
  it("klaim lunas + bukti → dokumen bukti berisi byte foto dan hasProof, dalam satu transaksi", async () => {
    const g = await groupWithTransfers();
    const s = await transferFrom(g, "Budi");
    expect(s.hasProof).toBe(false);

    await markSettlementPaidHandler(req("budi", { groupId: g.groupId, settlementId: s.id, proof: jpeg() }));

    const after = await transferFrom(g, "Budi");
    expect(after).toMatchObject({ status: "claimed", hasProof: true });
    const proof = (await settlementProofRef(g.groupId, s.id).get()).data()!;
    expect(Buffer.from(proof["data"]).equals(JPEG)).toBe(true);
    expect(proof).toMatchObject({ mimeType: "image/jpeg", size: JPEG.length, uploadedBy: "budi", uploadedByMember: g.ids["Budi"] });
    await expectPendingCountConsistent(g.groupId);
  });

  it("foto palsu ditolak SEBELUM transaksi: transfer tetap pending, tidak ada dokumen bukti", async () => {
    const g = await groupWithTransfers();
    const s = await transferFrom(g, "Budi");
    const html = { mimeType: "image/jpeg", dataBase64: Buffer.from("<html>bukan foto</html>").toString("base64") };

    await expectCode(markSettlementPaidHandler(req("budi", { groupId: g.groupId, settlementId: s.id, proof: html })), "invalid-argument");

    expect(await transferFrom(g, "Budi")).toMatchObject({ status: "pending", hasProof: false });
    expect((await settlementProofRef(g.groupId, s.id).get()).exists).toBe(false);
    await expectPendingCountConsistent(g.groupId);
  });

  it("melampirkan bukti: pembayar, penerima, dan admin boleh; anggota lain dan orang luar ditolak", async () => {
    const g = await groupWithTransfers();
    const s = await transferFrom(g, "Budi"); // Budi → Alice (Alice juga admin)

    await expectCode(attachSettlementProofHandler(req("carol", { groupId: g.groupId, settlementId: s.id, proof: jpeg() })), "permission-denied");
    await expectCode(attachSettlementProofHandler(req("dina", { groupId: g.groupId, settlementId: s.id, proof: jpeg() })), "permission-denied");
    await expectCode(attachSettlementProofHandler(req("orang-luar", { groupId: g.groupId, settlementId: s.id, proof: jpeg() })), "permission-denied");
    expect((await settlementProofRef(g.groupId, s.id).get()).exists).toBe(false);

    await attachSettlementProofHandler(req("budi", { groupId: g.groupId, settlementId: s.id, proof: jpeg() }));
    const second = Buffer.concat([JPEG, Buffer.from(" versi 2")]);
    await attachSettlementProofHandler(req("alice", { groupId: g.groupId, settlementId: s.id, proof: jpeg(second) }));

    // Bukti baru menggantikan yang lama (satu dokumen per transfer); status tidak berubah.
    const proof = (await settlementProofRef(g.groupId, s.id).get()).data()!;
    expect(Buffer.from(proof["data"]).equals(second)).toBe(true);
    expect(await transferFrom(g, "Budi")).toMatchObject({ status: "pending", hasProof: true });
  });
});

describe("scan struk tanpa Storage", () => {
  const aiReceipt: AiReceipt = {
    isReceipt: true,
    merchant: "Warung",
    date: null,
    currency: "IDR",
    items: [{ name: "Nasi", quantity: 1, total: 20_000 }],
    subtotal: 20_000,
    tax: 0,
    service: 0,
    discount: 0,
    otherCharges: 0,
    total: 20_000,
  };
  const stubReader = () => ({ read: vi.fn<ReceiptReader["read"]>(async () => aiReceipt) });
  const actor = (uid: string) => ({ uid, isAnonymous: false, email: null });

  it("anggota: byte foto dan tipenya diteruskan ke pembaca AI, hasil dinormalisasi", async () => {
    const g = await setupGroup("alice", []);
    const reader = stubReader();
    const result = await scanReceipt(actor("alice"), { groupId: g.groupId, image: jpeg() }, reader, 5);
    expect(reader.read).toHaveBeenCalledOnce();
    const [bytes, mimeType] = reader.read.mock.calls[0]!;
    expect(bytes.equals(JPEG)).toBe(true);
    expect(mimeType).toBe("image/jpeg");
    expect(result).toMatchObject({ needsReview: false, remainingToday: 4, receipt: { total: 20_000 } });
  });

  it("bukan anggota atau grup tertutup → ditolak tanpa memanggil AI", async () => {
    const g = await setupGroup("alice", []);
    const reader = stubReader();
    await expectCode(scanReceipt(actor("orang-luar"), { groupId: g.groupId, image: jpeg() }, reader, 5), "permission-denied");
    await closeGroupHandler(req("alice", { groupId: g.groupId }));
    await expectCode(scanReceipt(actor("alice"), { groupId: g.groupId, image: jpeg() }, reader, 5), "failed-precondition");
    expect(reader.read).not.toHaveBeenCalled();
  });

  it("foto palsu ditolak tanpa menghabiskan kuota harian", async () => {
    const g = await setupGroup("alice", []);
    const reader = stubReader();
    const fake = { mimeType: "image/png", dataBase64: JPEG.toString("base64") };
    await expectCode(scanReceipt(actor("alice"), { groupId: g.groupId, image: fake }, reader, 1), "invalid-argument");
    // Kuota 1 masih utuh → scan yang sah berikutnya berhasil, lalu yang setelahnya ditolak.
    await scanReceipt(actor("alice"), { groupId: g.groupId, image: jpeg() }, reader, 1);
    await expectCode(scanReceipt(actor("alice"), { groupId: g.groupId, image: jpeg() }, reader, 1), "resource-exhausted");
    expect(reader.read).toHaveBeenCalledOnce();
  });
});
