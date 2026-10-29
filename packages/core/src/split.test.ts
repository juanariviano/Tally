import { describe, expect, it } from "vitest";
import { buildTransaction, computeSplits } from "./split";
import { TallyError } from "./errors";

const order = ["andi", "budi", "citra", "dewi"];

describe("computeSplits — 4 mode + rincian struk", () => {
  it("bayar sendiri: penanggung = pembayar (tidak menciptakan utang)", () => {
    expect(
      computeSplits({ mode: "self" }, { total: 50_000, payers: [{ memberId: "budi", amount: 50_000 }], memberOrder: order }),
    ).toEqual([{ memberId: "budi", amount: 50_000 }]);

    // Dua pembayar yang sama-sama bayar untuk dirinya sendiri.
    expect(
      computeSplits(
        { mode: "self" },
        {
          total: 80_000,
          payers: [
            { memberId: "dewi", amount: 30_000 },
            { memberId: "andi", amount: 50_000 },
          ],
          memberOrder: order,
        },
      ),
    ).toEqual([
      { memberId: "andi", amount: 50_000 },
      { memberId: "dewi", amount: 30_000 },
    ]);
  });

  it("bagi rata semua/sebagian anggota; sisa ke yang paling awal bergabung, apa pun urutan input", () => {
    const result = computeSplits(
      { mode: "equal", memberIds: ["citra", "andi", "budi"] },
      { total: 100_000, payers: [{ memberId: "andi", amount: 100_000 }], memberOrder: order },
    );
    expect(result).toEqual([
      { memberId: "andi", amount: 33_334 },
      { memberId: "budi", amount: 33_333 },
      { memberId: "citra", amount: 33_333 },
    ]);
  });

  it("ke orang tertentu: seluruh nominal ditanggung satu orang", () => {
    expect(
      computeSplits(
        { mode: "specific", memberId: "dewi" },
        { total: 120_000, payers: [{ memberId: "andi", amount: 120_000 }], memberOrder: order },
      ),
    ).toEqual([{ memberId: "dewi", amount: 120_000 }]);
  });

  it("nominal per orang: harus berjumlah sama dengan total; nol dibuang", () => {
    expect(
      computeSplits(
        {
          mode: "exact",
          amounts: [
            { memberId: "budi", amount: 70_000 },
            { memberId: "andi", amount: 30_000 },
            { memberId: "citra", amount: 0 },
          ],
        },
        { total: 100_000, payers: [{ memberId: "andi", amount: 100_000 }], memberOrder: order },
      ),
    ).toEqual([
      { memberId: "andi", amount: 30_000 },
      { memberId: "budi", amount: 70_000 },
    ]);
  });

  it("nominal per orang yang tidak cocok dengan total ditolak dengan pesan jelas", () => {
    const run = () =>
      computeSplits(
        { mode: "exact", amounts: [{ memberId: "andi", amount: 40_000 }] },
        { total: 50_000, payers: [{ memberId: "andi", amount: 50_000 }], memberOrder: order },
      );
    expect(run).toThrowError(TallyError);
    expect(run).toThrowError(/Rp40\.000.*Rp50\.000/);
  });

  it("rincian struk: pajak & service dibagi proporsional ke subtotal masing-masing (contoh CLAUDE.md)", () => {
    expect(
      computeSplits(
        {
          mode: "itemized",
          items: [
            { name: "Nasi goreng", price: 45_000, memberIds: ["andi"] },
            { name: "Lainnya", price: 205_000, memberIds: ["budi"] },
          ],
        },
        { total: 288_750, payers: [{ memberId: "andi", amount: 288_750 }], memberOrder: order },
      ),
    ).toEqual([
      { memberId: "andi", amount: 51_975 },
      { memberId: "budi", amount: 236_775 },
    ]);
  });

  it("rincian struk: item patungan dibagi rata dulu, lalu dikali pengali struk", () => {
    // subtotal: andi 20.000 + 10.000, budi 10.000, citra 10.000 = 50.000; total 57.750 (x1,155)
    expect(
      computeSplits(
        {
          mode: "itemized",
          items: [
            { name: "Es teh teko", price: 30_000, memberIds: ["citra", "andi", "budi"] },
            { name: "Ayam bakar", price: 20_000, memberIds: ["andi"] },
          ],
        },
        { total: 57_750, payers: [{ memberId: "budi", amount: 57_750 }], memberOrder: order },
      ),
    ).toEqual([
      { memberId: "andi", amount: 34_650 },
      { memberId: "budi", amount: 11_550 },
      { memberId: "citra", amount: 11_550 },
    ]);
  });

  it("rincian struk: diskon (total < subtotal) juga dibagi proporsional", () => {
    expect(
      computeSplits(
        {
          mode: "itemized",
          items: [
            { name: "A", price: 60_000, memberIds: ["andi"] },
            { name: "B", price: 40_000, memberIds: ["budi"] },
          ],
        },
        { total: 90_000, payers: [{ memberId: "andi", amount: 90_000 }], memberOrder: order },
      ),
    ).toEqual([
      { memberId: "andi", amount: 54_000 },
      { memberId: "budi", amount: 36_000 },
    ]);
  });

  it("menolak anggota yang tidak dikenal (misalnya ID anggota grup lain)", () => {
    const run = () =>
      computeSplits(
        { mode: "specific", memberId: "penyusup" },
        { total: 10_000, payers: [{ memberId: "andi", amount: 10_000 }], memberOrder: order },
      );
    expect(run).toThrowError(TallyError);
    try {
      run();
    } catch (error) {
      expect((error as TallyError).code).toBe("unknown_member");
    }
  });

  it("menolak struk yang semua harganya nol", () => {
    expect(() =>
      computeSplits(
        { mode: "itemized", items: [{ name: "Gratis", price: 0, memberIds: ["andi"] }] },
        { total: 10_000, payers: [{ memberId: "andi", amount: 10_000 }], memberOrder: order },
      ),
    ).toThrowError(TallyError);
  });
});

describe("buildTransaction", () => {
  it("menormalkan payer (urut anggota) dan menghitung split", () => {
    const tx = buildTransaction(
      {
        total: 90_000,
        payers: [
          { memberId: "citra", amount: 40_000 },
          { memberId: "andi", amount: 50_000 },
        ],
        split: { mode: "equal", memberIds: ["andi", "budi", "citra"] },
      },
      order,
    );
    expect(tx.payers).toEqual([
      { memberId: "andi", amount: 50_000 },
      { memberId: "citra", amount: 40_000 },
    ]);
    expect(tx.splits.map((s) => s.amount)).toEqual([30_000, 30_000, 30_000]);
  });

  it("menolak jumlah payer yang tidak sama dengan total", () => {
    expect(() =>
      buildTransaction(
        { total: 90_000, payers: [{ memberId: "andi", amount: 80_000 }], split: { mode: "self" } },
        order,
      ),
    ).toThrowError(/payer/i);
  });

  it("menolak payer ganda dan payer yang bukan anggota", () => {
    expect(() =>
      buildTransaction(
        {
          total: 100,
          payers: [
            { memberId: "andi", amount: 50 },
            { memberId: "andi", amount: 50 },
          ],
          split: { mode: "self" },
        },
        order,
      ),
    ).toThrowError(TallyError);
    expect(() =>
      buildTransaction({ total: 100, payers: [{ memberId: "x", amount: 100 }], split: { mode: "self" } }, order),
    ).toThrowError(TallyError);
  });

  it("menolak total nol atau desimal", () => {
    expect(() =>
      buildTransaction({ total: 0, payers: [{ memberId: "andi", amount: 0 }], split: { mode: "self" } }, order),
    ).toThrowError(TallyError);
    expect(() =>
      buildTransaction({ total: 10.5, payers: [{ memberId: "andi", amount: 10.5 }], split: { mode: "self" } }, order),
    ).toThrowError(TallyError);
  });
});
