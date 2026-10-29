import { describe, expect, it } from "vitest";
import {
  allocateProportional,
  isRupiah,
  splitEvenly,
  sumAmounts,
} from "./money";
import { TallyError } from "./errors";

describe("isRupiah", () => {
  it("menerima integer aman >= 0", () => {
    expect(isRupiah(0)).toBe(true);
    expect(isRupiah(1_250_000)).toBe(true);
    expect(isRupiah(Number.MAX_SAFE_INTEGER)).toBe(true);
  });

  it("menolak desimal, negatif, NaN, dan di luar batas aman", () => {
    expect(isRupiah(0.5)).toBe(false);
    expect(isRupiah(-1)).toBe(false);
    expect(isRupiah(Number.NaN)).toBe(false);
    expect(isRupiah(Number.POSITIVE_INFINITY)).toBe(false);
    expect(isRupiah(Number.MAX_SAFE_INTEGER + 1)).toBe(false);
    expect(isRupiah("100")).toBe(false);
  });
});

describe("splitEvenly", () => {
  it("membagi rata tanpa sisa", () => {
    expect(splitEvenly(90_000, ["a", "b", "c"])).toEqual([
      { memberId: "a", amount: 30_000 },
      { memberId: "b", amount: 30_000 },
      { memberId: "c", amount: 30_000 },
    ]);
  });

  it("memberikan sisa ke anggota paling awal (urutan bergabung)", () => {
    // 100.000 / 3 = 33.333,33 -> sisa 1 rupiah ke anggota pertama
    expect(splitEvenly(100_000, ["a", "b", "c"])).toEqual([
      { memberId: "a", amount: 33_334 },
      { memberId: "b", amount: 33_333 },
      { memberId: "c", amount: 33_333 },
    ]);
    // 100.001 / 3 -> sisa 2 rupiah ke dua anggota pertama
    expect(splitEvenly(100_001, ["a", "b", "c"]).map((x) => x.amount)).toEqual([
      33_334, 33_334, 33_333,
    ]);
  });

  it("menangani total lebih kecil dari jumlah anggota", () => {
    expect(splitEvenly(2, ["a", "b", "c"]).map((x) => x.amount)).toEqual([1, 1, 0]);
  });

  it("menolak daftar kosong dan anggota ganda", () => {
    expect(() => splitEvenly(100, [])).toThrowError(TallyError);
    expect(() => splitEvenly(100, ["a", "a"])).toThrowError(/ganda/);
  });

  it("menolak total yang bukan rupiah", () => {
    expect(() => splitEvenly(10.5, ["a"])).toThrowError(TallyError);
    expect(() => splitEvenly(-10, ["a"])).toThrowError(TallyError);
  });
});

describe("allocateProportional (largest remainder)", () => {
  it("contoh CLAUDE.md: porsi Rp45.000 dari subtotal Rp250.000 menjadi Rp51.975", () => {
    const result = allocateProportional(288_750, [
      { memberId: "a", weight: 45_000 },
      { memberId: "b", weight: 205_000 },
    ]);
    expect(result).toEqual([
      { memberId: "a", amount: 51_975 },
      { memberId: "b", amount: 236_775 },
    ]);
  });

  it("sisa jatuh ke pecahan terbesar, bukan selalu ke anggota pertama", () => {
    // 10 dibagi bobot 1:1:1 -> 3,33 masing-masing, sisa 1 ke a (tie-break urutan)
    expect(allocateProportional(10, [
      { memberId: "a", weight: 1 },
      { memberId: "b", weight: 1 },
      { memberId: "c", weight: 1 },
    ]).map((x) => x.amount)).toEqual([4, 3, 3]);

    // 10 dibagi 1:2 -> 3,33 dan 6,67 -> pecahan terbesar (0,67) milik b
    expect(allocateProportional(10, [
      { memberId: "a", weight: 1 },
      { memberId: "b", weight: 2 },
    ]).map((x) => x.amount)).toEqual([3, 7]);
  });

  it("anggota berbobot nol tidak pernah menerima sisa", () => {
    expect(allocateProportional(7, [
      { memberId: "a", weight: 0 },
      { memberId: "b", weight: 1 },
      { memberId: "c", weight: 1 },
    ]).map((x) => x.amount)).toEqual([0, 4, 3]);
  });

  it("aman untuk angka besar (tidak overflow karena memakai BigInt)", () => {
    const total = Number.MAX_SAFE_INTEGER;
    const result = allocateProportional(total, [
      { memberId: "a", weight: Number.MAX_SAFE_INTEGER },
      { memberId: "b", weight: 3 },
    ]);
    expect(sumAmounts(result)).toBe(total);
    for (const r of result) expect(Number.isSafeInteger(r.amount)).toBe(true);
  });

  it("menolak total bobot nol, bobot negatif/desimal, dan anggota ganda", () => {
    expect(() => allocateProportional(100, [{ memberId: "a", weight: 0 }])).toThrowError(TallyError);
    expect(() => allocateProportional(100, [{ memberId: "a", weight: -1 }])).toThrowError(TallyError);
    expect(() => allocateProportional(100, [{ memberId: "a", weight: 1.5 }])).toThrowError(TallyError);
    expect(() =>
      allocateProportional(100, [
        { memberId: "a", weight: 1 },
        { memberId: "a", weight: 1 },
      ]),
    ).toThrowError(TallyError);
  });
});
