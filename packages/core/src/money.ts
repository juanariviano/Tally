/**
 * Uang di Tally selalu INTEGER RUPIAH. Tidak ada float, tidak ada desimal.
 *
 * Pembagian dengan sisa dan alokasi proporsional memakai metode "largest remainder"
 * (metode Hamilton): setiap orang mendapat bagian bulat ke bawah, lalu sisa rupiah
 * dibagikan satu per satu ke pecahan terbesar. Bila pecahannya sama, yang lebih dulu
 * di daftar (urutan bergabung) didahulukan. Hasilnya selalu berjumlah tepat sama
 * dengan total dan deterministik.
 */
import { TallyError } from "./errors";

/** Nominal rupiah: integer aman (≤ 2^53 − 1) dan ≥ 0. */
export type Rupiah = number;

/** Satu baris "siapa berapa", dipakai untuk payer, split, dan hasil alokasi. */
export interface Allocation {
  memberId: string;
  amount: Rupiah;
}

export function isRupiah(value: unknown): value is Rupiah {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

export function assertRupiah(value: unknown, label = "Nominal"): asserts value is Rupiah {
  if (!isRupiah(value)) {
    throw new TallyError("invalid_amount", `${label} harus bilangan bulat rupiah yang tidak negatif.`);
  }
}

export function sumAmounts(items: readonly { amount: number }[]): number {
  let total = 0;
  for (const item of items) total += item.amount;
  return total;
}

function assertUniqueIds(ids: readonly string[]): void {
  const seen = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) throw new TallyError("duplicate_member", "Ada anggota ganda dalam daftar.");
    seen.add(id);
  }
}

/**
 * Membagi `total` ke `weights` secara proporsional dengan largest remainder.
 *
 * Perhitungan memakai BigInt agar `total × bobot` tidak kehilangan presisi walau
 * hasil kalinya melewati 2^53. Urutan input = urutan tie-break.
 */
export function allocateProportional(
  total: Rupiah,
  weights: readonly { memberId: string; weight: number }[],
): Allocation[] {
  assertRupiah(total, "Total");
  if (weights.length === 0) throw new TallyError("empty_members", "Pilih minimal satu anggota.");
  assertUniqueIds(weights.map((w) => w.memberId));
  for (const w of weights) assertRupiah(w.weight, "Bobot");

  const weightSum = weights.reduce((sum, w) => sum + BigInt(w.weight), 0n);
  if (weightSum === 0n) throw new TallyError("zero_weight", "Total bobot tidak boleh nol.");

  const bigTotal = BigInt(total);
  const rows = weights.map((w, index) => {
    const product = bigTotal * BigInt(w.weight);
    return { memberId: w.memberId, index, amount: product / weightSum, remainder: product % weightSum };
  });

  // Sisa rupiah yang belum terbagi selalu < jumlah anggota berpecahan > 0,
  // sehingga anggota berbobot nol tidak pernah menerima sisa.
  let leftover = bigTotal - rows.reduce((sum, r) => sum + r.amount, 0n);
  const byRemainder = [...rows].sort((a, b) => {
    if (a.remainder !== b.remainder) return a.remainder > b.remainder ? -1 : 1;
    return a.index - b.index;
  });
  for (const row of byRemainder) {
    if (leftover === 0n) break;
    row.amount += 1n;
    leftover -= 1n;
  }

  return rows.map((r) => ({ memberId: r.memberId, amount: Number(r.amount) }));
}

/** Bagi rata. Sisa rupiah jatuh ke anggota paling awal di `memberIds`. */
export function splitEvenly(total: Rupiah, memberIds: readonly string[]): Allocation[] {
  return allocateProportional(
    total,
    memberIds.map((memberId) => ({ memberId, weight: 1 })),
  );
}
