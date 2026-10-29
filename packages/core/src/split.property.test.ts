import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { sumAmounts } from "./money";
import { buildTransaction } from "./split";
import { arbMemberIds, arbTransactionInput } from "./testing/arbitraries";

const RUNS = { numRuns: 2_000 };

const arbCase = arbMemberIds.chain((members) =>
  arbTransactionInput(members).map((input) => ({ members, input })),
);

describe("invarian transaksi (fast-check)", () => {
  it("invarian 1 & 2: jumlah split = total dan jumlah payer = total", () => {
    fc.assert(
      fc.property(arbCase, ({ members, input }) => {
        const tx = buildTransaction(input, members);
        return sumAmounts(tx.splits) === input.total && sumAmounts(tx.payers) === input.total;
      }),
      RUNS,
    );
  });

  it("invarian 6: tidak ada nominal desimal, negatif, atau nol di payer/split", () => {
    fc.assert(
      fc.property(arbCase, ({ members, input }) => {
        const tx = buildTransaction(input, members);
        return [...tx.payers, ...tx.splits].every(
          (a) => Number.isSafeInteger(a.amount) && a.amount > 0,
        );
      }),
      RUNS,
    );
  });

  it("invarian 5: deterministik", () => {
    fc.assert(
      fc.property(arbCase, ({ members, input }) => {
        expect(buildTransaction(input, members)).toEqual(buildTransaction(input, members));
      }),
      RUNS,
    );
  });

  it("split hanya berisi anggota grup, unik, dan terurut sesuai urutan bergabung", () => {
    fc.assert(
      fc.property(arbCase, ({ members, input }) => {
        const tx = buildTransaction(input, members);
        const positions = tx.splits.map((s) => members.indexOf(s.memberId));
        return (
          positions.every((p) => p >= 0) &&
          positions.every((p, i) => i === 0 || p > positions[i - 1]!)
        );
      }),
      RUNS,
    );
  });
});
