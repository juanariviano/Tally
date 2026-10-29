import { describe, expect, it } from "vitest";
import { formatRupiah, formatRupiahSigned, parseQuickEntry, parseRupiahInput } from "./format";

describe("formatRupiah", () => {
  it("memakai format Rp1.250.000 (titik ribuan, tanpa spasi)", () => {
    expect(formatRupiah(0)).toBe("Rp0");
    expect(formatRupiah(500)).toBe("Rp500");
    expect(formatRupiah(1_250_000)).toBe("Rp1.250.000");
    expect(formatRupiah(-75_000)).toBe("-Rp75.000");
  });

  it("formatRupiahSigned menambahkan tanda", () => {
    expect(formatRupiahSigned(50_000)).toBe("+Rp50.000");
    expect(formatRupiahSigned(-50_000)).toBe("-Rp50.000");
    expect(formatRupiahSigned(0)).toBe("Rp0");
  });
});

describe("parseRupiahInput", () => {
  it.each([
    ["85000", 85_000],
    ["85.000", 85_000],
    ["Rp1.250.000", 1_250_000],
    ["rp 1.250.000", 1_250_000],
    ["Rp12.500,00", 12_500],
    ["85rb", 85_000],
    ["85 ribu", 85_000],
    ["12,5rb", 12_500],
    ["150k", 150_000],
    ["1,5jt", 1_500_000],
    ["1.5 juta", 1_500_000],
    ["2jt", 2_000_000],
    ["1.250rb", 1_250_000],
  ])("%s → %d", (text, expected) => {
    expect(parseRupiahInput(text)).toBe(expected);
  });

  it.each(["", "abc", "1,25", "Rp", "-5000", "0,0001rb", "12.34.5"])("menolak %j", (text) => {
    expect(parseRupiahInput(text)).toBeNull();
  });
});

describe("parseQuickEntry (ketik satu kalimat)", () => {
  it.each([
    ["Nasi padang 85rb", { title: "Nasi padang", amount: 85_000 }],
    ["85rb nasi padang", { title: "nasi padang", amount: 85_000 }],
    ["Bensin Rp150.000", { title: "Bensin", amount: 150_000 }],
    ["Sewa vila 3,5jt", { title: "Sewa vila", amount: 3_500_000 }],
    ["Makan", { title: "Makan", amount: null }],
    ["150000", { title: "", amount: 150_000 }],
    ["Tiket kereta 2 orang 350rb", { title: "Tiket kereta 2 orang", amount: 350_000 }],
  ])("%j", (text, expected) => {
    expect(parseQuickEntry(text)).toEqual(expected);
  });
});
