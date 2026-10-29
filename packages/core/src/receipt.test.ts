import { describe, expect, it } from "vitest";
import { checkReceipt, receiptChargesMultiplier } from "./receipt";

const base = {
  merchant: "Warung Bu Tini",
  date: "2026-10-20",
  items: [
    { name: "Nasi goreng", quantity: 1, total: 45_000 },
    { name: "Es teh", quantity: 2, total: 16_000 },
    { name: "Ayam bakar", quantity: 1, total: 189_000 },
  ],
  subtotal: 250_000,
  tax: 26_250,
  service: 12_500,
  discount: 0,
  otherCharges: 0,
  total: 288_750,
};

describe("checkReceipt", () => {
  it("struk yang konsisten tidak perlu dikoreksi", () => {
    expect(checkReceipt(base)).toEqual({ ok: true, issues: [] });
  });

  it("menandai jumlah item yang tidak cocok dengan subtotal", () => {
    const result = checkReceipt({ ...base, subtotal: 260_000, total: 298_750 });
    expect(result.ok).toBe(false);
    expect(result.issues[0]).toMatch(/item/i);
  });

  it("menandai subtotal + pajak + service − diskon yang tidak cocok dengan total", () => {
    const result = checkReceipt({ ...base, total: 300_000 });
    expect(result.ok).toBe(false);
    expect(result.issues.join(" ")).toMatch(/total/i);
  });
});

describe("receiptChargesMultiplier", () => {
  it("menghitung pengali struk (total / subtotal) untuk ditampilkan", () => {
    expect(receiptChargesMultiplier(base)).toBeCloseTo(1.155, 5);
    expect(receiptChargesMultiplier({ ...base, subtotal: 0 })).toBeNull();
  });
});
