/**
 * Mode split. Setiap mode berakhir sebagai daftar { memberId, amount } yang
 * jumlahnya tepat sama dengan total transaksi.
 *
 *  - self      : bayar sendiri — tiap pembayar menanggung yang ia bayar (tidak ada utang)
 *  - equal     : bagi rata ke semua atau sebagian anggota
 *  - specific  : ke orang tertentu — satu orang menanggung seluruhnya
 *  - exact     : nominal per orang — jumlahnya wajib sama dengan total
 *  - itemized  : rincian struk — item dibagi ke pemesannya, lalu pajak/service/diskon
 *                dibagi proporsional terhadap subtotal masing-masing orang
 */
import { formatRupiah } from "./format";
import { TallyError } from "./errors";
import { allocateProportional, assertRupiah, splitEvenly, sumAmounts, type Allocation, type Rupiah } from "./money";

export interface ItemizedItem {
  name: string;
  price: Rupiah;
  memberIds: string[];
}

export type SplitSpec =
  | { mode: "self" }
  | { mode: "equal"; memberIds: string[] }
  | { mode: "specific"; memberId: string }
  | { mode: "exact"; amounts: Allocation[] }
  | { mode: "itemized"; items: ItemizedItem[] };

export type SplitMode = SplitSpec["mode"];

export interface SplitContext {
  total: Rupiah;
  payers: readonly Allocation[];
  /** Semua anggota grup dalam urutan bergabung (dipakai untuk validasi dan tie-break). */
  memberOrder: readonly string[];
}

export interface TransactionDraft {
  total: Rupiah;
  payers: readonly Allocation[];
  split: SplitSpec;
}

export interface BuiltTransaction {
  total: Rupiah;
  payers: Allocation[];
  splits: Allocation[];
}

function indexOfMembers(memberOrder: readonly string[]): Map<string, number> {
  return new Map(memberOrder.map((id, i) => [id, i]));
}

function assertKnown(memberId: string, index: Map<string, number>): void {
  if (!index.has(memberId)) {
    throw new TallyError("unknown_member", "Ada anggota yang tidak terdaftar di grup ini.");
  }
}

function assertUnique(ids: readonly string[]): void {
  if (new Set(ids).size !== ids.length) {
    throw new TallyError("duplicate_member", "Ada anggota ganda dalam daftar.");
  }
}

function byOrder(index: Map<string, number>) {
  return (a: string, b: string) => index.get(a)! - index.get(b)!;
}

/** Gabungkan baris per anggota, buang yang nol, urutkan sesuai urutan bergabung. */
function normalize(allocations: readonly Allocation[], index: Map<string, number>): Allocation[] {
  const totals = new Map<string, number>();
  for (const a of allocations) {
    assertKnown(a.memberId, index);
    assertRupiah(a.amount);
    totals.set(a.memberId, (totals.get(a.memberId) ?? 0) + a.amount);
  }
  return [...totals.entries()]
    .filter(([, amount]) => amount > 0)
    .sort(([a], [b]) => byOrder(index)(a, b))
    .map(([memberId, amount]) => ({ memberId, amount }));
}

export function computeSplits(spec: SplitSpec, ctx: SplitContext): Allocation[] {
  assertRupiah(ctx.total, "Total");
  const index = indexOfMembers(ctx.memberOrder);

  switch (spec.mode) {
    case "self":
      return normalize(ctx.payers, index);

    case "equal": {
      if (spec.memberIds.length === 0) throw new TallyError("empty_members", "Pilih minimal satu anggota.");
      assertUnique(spec.memberIds);
      spec.memberIds.forEach((id) => assertKnown(id, index));
      const ordered = [...spec.memberIds].sort(byOrder(index));
      return normalize(splitEvenly(ctx.total, ordered), index);
    }

    case "specific":
      assertKnown(spec.memberId, index);
      return [{ memberId: spec.memberId, amount: ctx.total }];

    case "exact": {
      assertUnique(spec.amounts.map((a) => a.memberId));
      spec.amounts.forEach((a) => assertRupiah(a.amount, "Nominal per orang"));
      const sum = sumAmounts(spec.amounts);
      if (sum !== ctx.total) {
        throw new TallyError(
          "sum_mismatch",
          `Jumlah nominal per orang (${formatRupiah(sum)}) harus sama dengan total (${formatRupiah(ctx.total)}).`,
        );
      }
      return normalize(spec.amounts, index);
    }

    case "itemized": {
      if (spec.items.length === 0) throw new TallyError("empty_members", "Tambahkan minimal satu item.");
      // 1) Subtotal per orang: harga tiap item dibagi rata ke pemesannya.
      const subtotals = new Map<string, number>();
      for (const item of spec.items) {
        assertRupiah(item.price, `Harga "${item.name}"`);
        if (item.memberIds.length === 0) {
          throw new TallyError("empty_members", `Pilih siapa yang memesan "${item.name}".`);
        }
        assertUnique(item.memberIds);
        item.memberIds.forEach((id) => assertKnown(id, index));
        for (const share of splitEvenly(item.price, [...item.memberIds].sort(byOrder(index)))) {
          subtotals.set(share.memberId, (subtotals.get(share.memberId) ?? 0) + share.amount);
        }
      }
      if (sumAmounts([...subtotals.values()].map((amount) => ({ amount }))) === 0) {
        throw new TallyError("zero_weight", "Semua harga item nol; isi harga minimal satu item.");
      }
      // 2) Total struk (sudah termasuk pajak, service, diskon) dibagi proporsional ke subtotal.
      const weights = [...subtotals.entries()]
        .sort(([a], [b]) => byOrder(index)(a, b))
        .map(([memberId, weight]) => ({ memberId, weight }));
      return normalize(allocateProportional(ctx.total, weights), index);
    }
  }
}

/**
 * Memvalidasi draf transaksi lalu menghitung split-nya. Dipakai server (sumber kebenaran)
 * dan klien (pratinjau). Melempar TallyError dengan pesan berbahasa Indonesia.
 */
export function buildTransaction(draft: TransactionDraft, memberOrder: readonly string[]): BuiltTransaction {
  assertRupiah(draft.total, "Total");
  if (draft.total === 0) throw new TallyError("invalid_amount", "Total harus lebih dari Rp0.");

  const index = indexOfMembers(memberOrder);
  if (draft.payers.length === 0) throw new TallyError("empty_members", "Pilih siapa yang membayar.");
  assertUnique(draft.payers.map((p) => p.memberId));
  draft.payers.forEach((p) => assertRupiah(p.amount, "Nominal payer"));
  const paid = sumAmounts(draft.payers);
  if (paid !== draft.total) {
    throw new TallyError(
      "sum_mismatch",
      `Jumlah yang dibayar payer (${formatRupiah(paid)}) harus sama dengan total (${formatRupiah(draft.total)}).`,
    );
  }

  const payers = normalize(draft.payers, index);
  const splits = computeSplits(draft.split, { total: draft.total, payers, memberOrder });

  // Pertahanan terakhir: invarian 1 dan 2 harus selalu benar sebelum disimpan.
  if (sumAmounts(splits) !== draft.total || sumAmounts(payers) !== draft.total) {
    throw new TallyError("invalid_state", "Perhitungan split tidak konsisten.");
  }
  return { total: draft.total, payers, splits };
}
