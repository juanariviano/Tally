import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { computeBalances, sumBalances } from "./balances";
import { settleBalances } from "./settle";
import { buildTransaction } from "./split";
import { arbMemberIds, arbTransactionInput } from "./testing/arbitraries";

const RUNS = { numRuns: 1_000 };

/** Grup acak: anggota + 0..25 transaksi acak yang valid. */
const arbGroup = arbMemberIds.chain((members) =>
  fc
    .array(arbTransactionInput(members), { maxLength: 25 })
    .map((inputs) => ({ members, txs: inputs.map((input) => buildTransaction(input, members)) })),
);

describe("invarian saldo & settle up (fast-check)", () => {
  it("invarian 3: jumlah semua saldo bersih dalam satu grup = 0", () => {
    fc.assert(
      fc.property(arbGroup, ({ txs }) => sumBalances(computeBalances(txs)) === 0),
      RUNS,
    );
  });

  it("invarian 4: menjalankan semua transfer membuat semua saldo = 0, dengan paling banyak n−1 transfer", () => {
    fc.assert(
      fc.property(arbGroup, ({ members, txs }) => {
        const balances = computeBalances(txs);
        const transfers = settleBalances(balances, members);
        const after = { ...balances };
        for (const t of transfers) {
          expect(t.fromMember).not.toBe(t.toMember);
          expect(Number.isSafeInteger(t.amount) && t.amount > 0).toBe(true);
          after[t.fromMember] = (after[t.fromMember] ?? 0) + t.amount; // pembayar melunasi utang
          after[t.toMember] = (after[t.toMember] ?? 0) - t.amount; // penerima tidak lagi berpiutang
        }
        expect(Object.values(after).every((v) => v === 0)).toBe(true);
        const nonZero = Object.values(balances).filter((v) => v !== 0).length;
        expect(transfers.length).toBeLessThanOrEqual(Math.max(0, nonZero - 1));
      }),
      RUNS,
    );
  });

  it("invarian 5: settle up deterministik", () => {
    fc.assert(
      fc.property(arbGroup, ({ members, txs }) => {
        const balances = computeBalances(txs);
        expect(settleBalances(balances, members)).toEqual(settleBalances({ ...balances }, members));
      }),
      RUNS,
    );
  });
});
