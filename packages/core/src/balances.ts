/**
 * Saldo bersih anggota = total yang ia bayarkan − total yang ia tanggung.
 * Positif: ia akan menerima uang. Negatif: ia perlu membayar.
 */
import type { Allocation } from "./money";

/** memberId → saldo bersih (integer rupiah, boleh negatif). Kunci bernilai nol dibuang. */
export type Balances = Record<string, number>;

export interface TransferLike {
  fromMember: string;
  toMember: string;
  amount: number;
}

export function isTransferParty(transfer: Pick<TransferLike, "fromMember" | "toMember">, memberId: string | null): boolean {
  return memberId !== null && (transfer.fromMember === memberId || transfer.toMember === memberId);
}

export function transactionDelta(tx: { payers: readonly Allocation[]; splits: readonly Allocation[] }): Balances {
  const delta: Balances = {};
  for (const p of tx.payers) delta[p.memberId] = (delta[p.memberId] ?? 0) + p.amount;
  for (const s of tx.splits) delta[s.memberId] = (delta[s.memberId] ?? 0) - s.amount;
  return normalizeBalances(delta);
}

/** base + sign × delta, dengan kunci nol dibuang. Tidak mengubah input. */
export function addBalances(base: Balances, delta: Balances, sign: 1 | -1 = 1): Balances {
  const result: Balances = { ...base };
  for (const [memberId, value] of Object.entries(delta)) {
    result[memberId] = (result[memberId] ?? 0) + sign * value;
  }
  return normalizeBalances(result);
}

export function computeBalances(
  txs: readonly { payers: readonly Allocation[]; splits: readonly Allocation[] }[],
): Balances {
  return txs.reduce<Balances>((acc, tx) => addBalances(acc, transactionDelta(tx)), {});
}

/** Buang kunci bernilai nol dan urutkan kunci, agar dua saldo bisa dibandingkan apa adanya. */
export function normalizeBalances(balances: Balances): Balances {
  const result: Balances = {};
  for (const key of Object.keys(balances).sort()) {
    const value = balances[key]!;
    if (value !== 0) result[key] = value;
  }
  return result;
}

export function sumBalances(balances: Balances): number {
  return Object.values(balances).reduce((a, b) => a + b, 0);
}

export function isZeroBalances(balances: Balances): boolean {
  return Object.values(balances).every((v) => v === 0);
}

/**
 * Posisi bersih tiap anggota: saldo putaran berjalan + transfer yang belum lunas.
 * Transfer pending A→B berarti A masih harus membayar B.
 */
export function netPositions(openBalances: Balances, pending: readonly TransferLike[]): Balances {
  const result: Balances = { ...openBalances };
  for (const t of pending) {
    result[t.fromMember] = (result[t.fromMember] ?? 0) - t.amount;
    result[t.toMember] = (result[t.toMember] ?? 0) + t.amount;
  }
  return normalizeBalances(result);
}
