/**
 * Pemeriksaan konsistensi struk (hasil baca AI atau ketikan manual).
 * Struk dianggap konsisten bila:
 *   jumlah item = subtotal, dan
 *   subtotal + pajak (PB1) + service + biaya lain − diskon = total.
 * Bila tidak, struk ditandai untuk dikoreksi pengguna — tidak pernah disimpan diam-diam.
 */
import { formatRupiah } from "./format";

export interface ReceiptLike {
  items: readonly { name: string; total: number }[];
  subtotal: number;
  tax: number;
  service: number;
  discount: number;
  otherCharges?: number;
  total: number;
}

export function checkReceipt(receipt: ReceiptLike): { ok: boolean; issues: string[] } {
  const issues: string[] = [];
  const itemsSum = receipt.items.reduce((sum, item) => sum + item.total, 0);
  if (itemsSum !== receipt.subtotal) {
    issues.push(
      `Jumlah harga item (${formatRupiah(itemsSum)}) tidak sama dengan subtotal (${formatRupiah(receipt.subtotal)}).`,
    );
  }
  const expected =
    receipt.subtotal + receipt.tax + receipt.service + (receipt.otherCharges ?? 0) - receipt.discount;
  if (expected !== receipt.total) {
    issues.push(
      `Subtotal + pajak + service − diskon (${formatRupiah(expected)}) tidak sama dengan total (${formatRupiah(receipt.total)}).`,
    );
  }
  return { ok: issues.length === 0, issues };
}

/** Pengali struk (total ÷ subtotal), hanya untuk ditampilkan, mis. "×1,155". */
export function receiptChargesMultiplier(receipt: Pick<ReceiptLike, "subtotal" | "total">): number | null {
  return receipt.subtotal > 0 ? receipt.total / receipt.subtotal : null;
}
