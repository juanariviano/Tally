/**
 * Settle up: dari saldo bersih, cocokkan yang paling berutang dengan yang paling
 * berpiutang secara berulang (greedy). Setiap langkah membuat minimal satu orang
 * bersaldo nol, jadi hasilnya paling banyak n−1 transfer.
 *
 * Catatan jujur: mencari jumlah transfer yang BENAR-BENAR minimum adalah masalah
 * NP-hard. Greedy ini cepat dan cukup baik, tetapi tidak dijamin minimum mutlak.
 */
import { formatRupiah } from "./format";
import { TallyError } from "./errors";
import type { Balances } from "./balances";
import type { Rupiah } from "./money";

export interface Transfer {
  fromMember: string;
  toMember: string;
  amount: Rupiah;
}

interface Party {
  memberId: string;
  order: number;
  amount: number;
}

/** Nominal terbesar dulu; bila sama, yang lebih dulu bergabung. */
function compareParties(a: Party, b: Party): number {
  return b.amount - a.amount || a.order - b.order;
}

export function settleBalances(balances: Balances, memberOrder: readonly string[]): Transfer[] {
  const order = new Map(memberOrder.map((id, i) => [id, i]));
  const debtors: Party[] = [];
  const creditors: Party[] = [];
  let sum = 0;

  for (const [memberId, value] of Object.entries(balances)) {
    if (!order.has(memberId)) {
      throw new TallyError("unknown_member", "Saldo berisi anggota yang tidak terdaftar di grup ini.");
    }
    if (!Number.isSafeInteger(value)) {
      throw new TallyError("invalid_amount", "Saldo harus bilangan bulat rupiah.");
    }
    sum += value;
    if (value < 0) debtors.push({ memberId, order: order.get(memberId)!, amount: -value });
    if (value > 0) creditors.push({ memberId, order: order.get(memberId)!, amount: value });
  }
  if (sum !== 0) {
    throw new TallyError("unbalanced", `Saldo grup tidak seimbang (selisih ${formatRupiah(sum)}).`);
  }

  const transfers: Transfer[] = [];
  while (debtors.length > 0 && creditors.length > 0) {
    debtors.sort(compareParties);
    creditors.sort(compareParties);
    const debtor = debtors[0]!;
    const creditor = creditors[0]!;
    const amount = Math.min(debtor.amount, creditor.amount);

    transfers.push({ fromMember: debtor.memberId, toMember: creditor.memberId, amount });
    debtor.amount -= amount;
    creditor.amount -= amount;
    if (debtor.amount === 0) debtors.shift();
    if (creditor.amount === 0) creditors.shift();
  }
  return transfers;
}
