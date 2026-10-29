/**
 * Generator data acak (fast-check) untuk property test. Hanya dipakai test.
 */
import fc from "fast-check";
import type { Allocation } from "../money";
import type { SplitSpec } from "../split";

/** Total transaksi: kebanyakan nominal wajar, sebagian kecil (uji sisa), sebagian sangat besar. */
export const arbTotal = fc.oneof(
  { weight: 6, arbitrary: fc.integer({ min: 1, max: 50_000_000 }) },
  { weight: 2, arbitrary: fc.integer({ min: 1, max: 100 }) },
  { weight: 1, arbitrary: fc.integer({ min: 1, max: Number.MAX_SAFE_INTEGER }) },
);

/** Daftar ID anggota unik, urutan = urutan bergabung. */
export const arbMemberIds = fc.uniqueArray(fc.stringMatching(/^[a-z][a-z0-9]{0,7}$/), {
  minLength: 1,
  maxLength: 12,
});

/** Memecah `total` menjadi `parts` bilangan >= 0 yang jumlahnya tepat `total`. */
export function arbPartition(total: number, parts: number): fc.Arbitrary<number[]> {
  return fc
    .array(fc.integer({ min: 0, max: total }), { minLength: parts - 1, maxLength: parts - 1 })
    .map((cuts) => {
      const points = [0, ...cuts.sort((a, b) => a - b), total];
      return points.slice(1).map((value, i) => value - points[i]!);
    });
}

export function arbPayers(members: string[], total: number): fc.Arbitrary<Allocation[]> {
  return fc
    .subarray(members, { minLength: 1 })
    .chain((ids) =>
      arbPartition(total, ids.length).map((parts) =>
        ids.map((memberId, i) => ({ memberId, amount: parts[i]! })).filter((p) => p.amount > 0),
      ),
    );
}

export function arbSplitSpec(members: string[], total: number): fc.Arbitrary<SplitSpec> {
  return fc.oneof(
    fc.constant<SplitSpec>({ mode: "self" }),
    fc.subarray(members, { minLength: 1 }).map<SplitSpec>((memberIds) => ({ mode: "equal", memberIds })),
    fc.constantFrom(...members).map<SplitSpec>((memberId) => ({ mode: "specific", memberId })),
    fc
      .subarray(members, { minLength: 1 })
      .chain((ids) =>
        arbPartition(total, ids.length).map<SplitSpec>((parts) => ({
          mode: "exact",
          amounts: ids.map((memberId, i) => ({ memberId, amount: parts[i]! })),
        })),
      ),
    fc
      .array(
        fc.record({
          name: fc.constant("Item"),
          price: fc.integer({ min: 0, max: 2_000_000 }),
          memberIds: fc.subarray(members, { minLength: 1 }),
        }),
        { minLength: 1, maxLength: 8 },
      )
      .filter((items) => items.some((item) => item.price > 0))
      .map<SplitSpec>((items) => ({ mode: "itemized", items })),
  );
}

export interface ArbTransactionInput {
  total: number;
  payers: Allocation[];
  split: SplitSpec;
}

export function arbTransactionInput(
  members: string[],
  maxTotal = 10_000_000,
): fc.Arbitrary<ArbTransactionInput> {
  return fc.integer({ min: 1, max: maxTotal }).chain((total) =>
    fc.record({
      total: fc.constant(total),
      payers: arbPayers(members, total),
      split: arbSplitSpec(members, total),
    }),
  );
}
