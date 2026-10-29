import fc from "fast-check";
import { describe, it } from "vitest";
import { allocateProportional, splitEvenly, sumAmounts } from "./money";
import { arbMemberIds, arbTotal } from "./testing/arbitraries";

const RUNS = { numRuns: 2_000 };

describe("properti alokasi (largest remainder)", () => {
  it("bagi rata: jumlah hasil selalu sama dengan total, selisih antar anggota maksimal 1", () => {
    fc.assert(
      fc.property(arbTotal, arbMemberIds, (total, ids) => {
        const result = splitEvenly(total, ids);
        if (sumAmounts(result) !== total) return false;
        const amounts = result.map((r) => r.amount);
        return Math.max(...amounts) - Math.min(...amounts) <= 1;
      }),
      RUNS,
    );
  });

  it("proporsional: jumlah = total, tiap porsi integer >= 0, dan selisih dari kuota pasti < 1", () => {
    fc.assert(
      fc.property(
        arbTotal,
        fc.array(fc.integer({ min: 0, max: 1_000_000_000 }), { minLength: 1, maxLength: 15 }),
        (total, weights) => {
          fc.pre(weights.some((w) => w > 0));
          const input = weights.map((weight, i) => ({ memberId: `m${i}`, weight }));
          const result = allocateProportional(total, input);
          if (sumAmounts(result) !== total) return false;
          const W = weights.reduce((a, b) => a + BigInt(b), 0n);
          return result.every((r, i) => {
            if (!Number.isSafeInteger(r.amount) || r.amount < 0) return false;
            // |amount - total*w/W| < 1  <=>  |amount*W - total*w| < W
            const diff = BigInt(r.amount) * W - BigInt(total) * BigInt(weights[i]!);
            return (diff < 0n ? -diff : diff) < W;
          });
        },
      ),
      RUNS,
    );
  });

  it("deterministik: input yang sama selalu menghasilkan output identik (invarian 5)", () => {
    fc.assert(
      fc.property(
        arbTotal,
        fc.array(fc.integer({ min: 1, max: 1_000_000 }), { minLength: 1, maxLength: 10 }),
        (total, weights) => {
          const input = weights.map((weight, i) => ({ memberId: `m${i}`, weight }));
          return JSON.stringify(allocateProportional(total, input)) ===
            JSON.stringify(allocateProportional(total, input));
        },
      ),
      RUNS,
    );
  });
});
