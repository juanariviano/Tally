import { describe, expect, it } from "vitest";
import { computeBalances, netPositions } from "./balances";
import { settleBalances } from "./settle";
import { TallyError } from "./errors";

const order = ["andi", "budi", "citra", "dewi"];

describe("computeBalances", () => {
  it("saldo bersih = total dibayarkan − total ditanggung", () => {
    const balances = computeBalances([
      {
        payers: [{ memberId: "andi", amount: 90_000 }],
        splits: [
          { memberId: "andi", amount: 30_000 },
          { memberId: "budi", amount: 30_000 },
          { memberId: "citra", amount: 30_000 },
        ],
      },
      {
        payers: [{ memberId: "budi", amount: 20_000 }],
        splits: [{ memberId: "citra", amount: 20_000 }],
      },
    ]);
    expect(balances).toEqual({ andi: 60_000, budi: -10_000, citra: -50_000 });
  });
});

describe("settleBalances (greedy)", () => {
  it("mencocokkan yang paling berutang dengan yang paling berpiutang", () => {
    expect(settleBalances({ andi: 50_000, budi: -30_000, citra: -20_000 }, order)).toEqual([
      { fromMember: "budi", toMember: "andi", amount: 30_000 },
      { fromMember: "citra", toMember: "andi", amount: 20_000 },
    ]);
  });

  it("menghasilkan paling banyak n−1 transfer", () => {
    const transfers = settleBalances({ andi: 100, budi: 20, citra: -70, dewi: -50 }, order);
    expect(transfers).toEqual([
      { fromMember: "citra", toMember: "andi", amount: 70 },
      { fromMember: "dewi", toMember: "andi", amount: 30 },
      { fromMember: "dewi", toMember: "budi", amount: 20 },
    ]);
    expect(transfers.length).toBeLessThanOrEqual(3);
  });

  it("tie-break nominal sama memakai urutan bergabung", () => {
    expect(settleBalances({ dewi: 10, citra: 10, budi: -10, andi: -10 }, order)).toEqual([
      { fromMember: "andi", toMember: "citra", amount: 10 },
      { fromMember: "budi", toMember: "dewi", amount: 10 },
    ]);
  });

  it("saldo nol semua → tidak ada transfer", () => {
    expect(settleBalances({ andi: 0, budi: 0 }, order)).toEqual([]);
    expect(settleBalances({}, order)).toEqual([]);
  });

  it("menolak saldo yang jumlahnya tidak nol atau anggota tak dikenal", () => {
    expect(() => settleBalances({ andi: 10, budi: -5 }, order)).toThrowError(TallyError);
    expect(() => settleBalances({ andi: 10, asing: -10 }, order)).toThrowError(TallyError);
  });
});

describe("netPositions", () => {
  it("transfer yang belum lunas tetap dihitung sebagai utang/piutang", () => {
    // Putaran lalu: budi masih harus bayar andi 30.000. Putaran ini: budi menalangi 10.000 untuk andi.
    expect(
      netPositions({ budi: 10_000, andi: -10_000 }, [{ fromMember: "budi", toMember: "andi", amount: 30_000 }]),
    ).toEqual({ andi: 20_000, budi: -20_000 });
  });
});
