import { describe, expect, it } from "vitest";
import { LIMITS } from "./constants";
import {
  addTransactionInputSchema,
  attachProofInputSchema,
  createGroupInputSchema,
  joinGroupInputSchema,
  markSettlementPaidInputSchema,
  rupiahSchema,
  scanReceiptInputSchema,
  splitSpecSchema,
} from "./schemas";

const validTx = {
  groupId: "grp_123",
  clientRequestId: "6f1c2a4e-1b2c-4d5e-8f90-1234567890ab",
  title: "  Makan malam  ",
  total: 288_750,
  payers: [{ memberId: "m1", amount: 288_750 }],
  split: { mode: "equal", memberIds: ["m1", "m2"] },
};

describe("rupiahSchema", () => {
  it("hanya menerima integer aman >= 0", () => {
    expect(rupiahSchema.safeParse(0).success).toBe(true);
    expect(rupiahSchema.safeParse(1_250_000).success).toBe(true);
    expect(rupiahSchema.safeParse(1.5).success).toBe(false);
    expect(rupiahSchema.safeParse(-1).success).toBe(false);
    expect(rupiahSchema.safeParse(2 ** 53).success).toBe(false);
    expect(rupiahSchema.safeParse("1000").success).toBe(false);
  });
});

describe("addTransactionInputSchema", () => {
  it("menerima input valid dan merapikan spasi judul", () => {
    const parsed = addTransactionInputSchema.parse(validTx);
    expect(parsed.title).toBe("Makan malam");
  });

  it("menolak jumlah payer yang tidak sama dengan total", () => {
    const result = addTransactionInputSchema.safeParse({
      ...validTx,
      payers: [{ memberId: "m1", amount: 100 }],
    });
    expect(result.success).toBe(false);
  });

  it("menolak payer ganda, judul kosong, mode tak dikenal, dan field asing", () => {
    expect(
      addTransactionInputSchema.safeParse({
        ...validTx,
        payers: [
          { memberId: "m1", amount: 100_000 },
          { memberId: "m1", amount: 188_750 },
        ],
      }).success,
    ).toBe(false);
    expect(addTransactionInputSchema.safeParse({ ...validTx, title: "   " }).success).toBe(false);
    expect(addTransactionInputSchema.safeParse({ ...validTx, split: { mode: "magic" } }).success).toBe(false);
    // Field asing (misalnya uid atau createdBy dari klien) ditolak: identitas diambil dari request.auth.
    expect(addTransactionInputSchema.safeParse({ ...validTx, createdBy: "uid-palsu" }).success).toBe(false);
  });

  it("tidak lagi menerima receiptPath (foto struk tidak disimpan, ADR 0009)", () => {
    expect(
      addTransactionInputSchema.safeParse({ ...validTx, receiptPath: "groups/grp_123/receipts/u1/a.jpg" }).success,
    ).toBe(false);
  });
});

/** Base64 dari `bytes` byte nol (isi tidak penting; server memeriksa format sebenarnya). */
const base64Of = (bytes: number) => "AAAA".repeat(Math.floor(bytes / 3)) + ["", "AA==", "AAA="][bytes % 3];

describe("gambar di body permintaan (scan struk & bukti bayar)", () => {
  const proof = (dataBase64: string, mimeType = "image/jpeg") => ({ groupId: "g1", settlementId: "s1", proof: { mimeType, dataBase64 } });

  it("menerima gambar base64 yang valid, dan bukti bayar tetap opsional saat menandai lunas", () => {
    expect(scanReceiptInputSchema.safeParse({ groupId: "g1", image: { mimeType: "image/jpeg", dataBase64: base64Of(30) } }).success).toBe(true);
    expect(attachProofInputSchema.safeParse(proof(base64Of(30))).success).toBe(true);
    expect(markSettlementPaidInputSchema.safeParse({ groupId: "g1", settlementId: "s1" }).success).toBe(true);
    expect(markSettlementPaidInputSchema.safeParse(proof(base64Of(30))).success).toBe(true);
  });

  it("menolak gambar yang melebihi batas ukuran", () => {
    expect(attachProofInputSchema.safeParse(proof(base64Of(LIMITS.maxProofBytes))).success).toBe(true);
    expect(attachProofInputSchema.safeParse(proof(base64Of(LIMITS.maxProofBytes + 3))).success).toBe(false);
    const scan = (bytes: number) => ({ groupId: "g1", image: { mimeType: "image/jpeg", dataBase64: base64Of(bytes) } });
    expect(scanReceiptInputSchema.safeParse(scan(LIMITS.maxScanBytes)).success).toBe(true);
    expect(scanReceiptInputSchema.safeParse(scan(LIMITS.maxScanBytes + 3)).success).toBe(false);
  });

  it("menolak tipe selain gambar, termasuk HEIC untuk bukti bayar (tidak bisa ditampilkan di semua peramban)", () => {
    expect(attachProofInputSchema.safeParse(proof(base64Of(30), "application/pdf")).success).toBe(false);
    expect(attachProofInputSchema.safeParse(proof(base64Of(30), "image/heic")).success).toBe(false);
    expect(scanReceiptInputSchema.safeParse({ groupId: "g1", image: { mimeType: "image/heic", dataBase64: base64Of(30) } }).success).toBe(true);
    expect(scanReceiptInputSchema.safeParse({ groupId: "g1", image: { mimeType: "text/html", dataBase64: base64Of(30) } }).success).toBe(false);
  });

  it("menolak teks yang bukan base64, kosong, atau berisi field asing", () => {
    expect(attachProofInputSchema.safeParse(proof("<script>")).success).toBe(false);
    expect(attachProofInputSchema.safeParse(proof("abc")).success).toBe(false); // panjang bukan kelipatan 4
    expect(attachProofInputSchema.safeParse(proof("")).success).toBe(false);
    expect(
      attachProofInputSchema.safeParse({ ...proof(base64Of(30)), proofPath: "groups/g1/proofs/s1/a.jpg" }).success,
    ).toBe(false);
  });
});

describe("splitSpecSchema", () => {
  it("bagi rata butuh minimal satu anggota, tanpa duplikat", () => {
    expect(splitSpecSchema.safeParse({ mode: "equal", memberIds: [] }).success).toBe(false);
    expect(splitSpecSchema.safeParse({ mode: "equal", memberIds: ["a", "a"] }).success).toBe(false);
    expect(splitSpecSchema.safeParse({ mode: "equal", memberIds: ["a", "b"] }).success).toBe(true);
  });
});

describe("createGroupInputSchema & joinGroupInputSchema", () => {
  it("nama grup dan nama tampilan dirapikan dan dibatasi panjangnya", () => {
    const parsed = createGroupInputSchema.parse({
      clientRequestId: "abcdef1234567890",
      name: " Liburan Bali ",
      displayName: " Juan ",
      friendNames: [" Budi ", "Citra"],
    });
    expect(parsed.name).toBe("Liburan Bali");
    expect(parsed.friendNames).toEqual(["Budi", "Citra"]);
    expect(
      createGroupInputSchema.safeParse({ clientRequestId: "abcdef1234567890", name: "x".repeat(61), displayName: "J" })
        .success,
    ).toBe(false);
  });

  it("token undangan harus base64url 43 karakter (256 bit)", () => {
    const token = "A".repeat(43);
    expect(joinGroupInputSchema.safeParse({ token, displayName: "Tamu" }).success).toBe(true);
    expect(joinGroupInputSchema.safeParse({ token: "pendek", displayName: "Tamu" }).success).toBe(false);
    expect(joinGroupInputSchema.safeParse({ token: `${"A".repeat(42)}/`, displayName: "Tamu" }).success).toBe(false);
  });
});
