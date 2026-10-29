/**
 * Model murni untuk dokumen `summary/balances` dan penghitung `pendingCount` di dokumen grup.
 *
 * Cloud Functions memanggil fungsi-fungsi ini DI DALAM transaksi Firestore: baca dokumen,
 * hitung keadaan baru di sini, lalu tulis. Karena logikanya murni, invarian 7, 8, dan 9 bisa
 * dibuktikan dengan property test tanpa Firestore (lihat ledger.property.test.ts).
 *
 * Putaran settle up memakai nomor urut transaksi (`seq`):
 *  - setiap transaksi baru mendapat seq = txSeq + 1;
 *  - settle up mengunci semua transaksi dengan seq ≤ txSeq saat itu (settledThroughSeq),
 *    sehingga transaksi baru setelah settle up otomatis masuk putaran berikutnya;
 *  - settle up hanya menulis O(jumlah anggota) dokumen, berapa pun jumlah transaksinya.
 */
import { addBalances, isZeroBalances, transactionDelta, type Balances } from "./balances";
import type { SettlementStatus } from "./docs";
import { TallyError } from "./errors";
import type { Allocation } from "./money";
import { settleBalances, type Transfer } from "./settle";

export interface LedgerTransaction {
  payers: readonly Allocation[];
  splits: readonly Allocation[];
}

export interface SummaryState {
  /** Saldo putaran berjalan: transaksi tidak terhapus dengan seq > settledThroughSeq. */
  balances: Balances;
  /** Nomor urut transaksi terakhir yang sudah dibagikan. */
  txSeq: number;
  /** Transaksi dengan seq ≤ nilai ini sudah masuk putaran settle up (terkunci). */
  settledThroughSeq: number;
  /** Naik setiap kali summary berubah; dipakai untuk mendeteksi perubahan bersamaan. */
  version: number;
}

export function emptySummary(): SummaryState {
  return { balances: {}, txSeq: 0, settledThroughSeq: 0, version: 0 };
}

export function isTransactionLocked(seq: number, summary: Pick<SummaryState, "settledThroughSeq">): boolean {
  return seq <= summary.settledThroughSeq;
}

function assertEditable(seq: number, summary: SummaryState): void {
  if (isTransactionLocked(seq, summary)) {
    throw new TallyError(
      "transaction_locked",
      "Transaksi ini sudah masuk putaran settle up sehingga tidak bisa diubah atau dihapus.",
    );
  }
}

export function applyTransactionAdded(
  summary: SummaryState,
  tx: LedgerTransaction,
): { summary: SummaryState; seq: number } {
  const seq = summary.txSeq + 1;
  return {
    seq,
    summary: {
      ...summary,
      balances: addBalances(summary.balances, transactionDelta(tx)),
      txSeq: seq,
      version: summary.version + 1,
    },
  };
}

export function applyTransactionUpdated(
  summary: SummaryState,
  before: LedgerTransaction,
  after: LedgerTransaction,
  seq: number,
): SummaryState {
  assertEditable(seq, summary);
  const withoutOld = addBalances(summary.balances, transactionDelta(before), -1);
  return {
    ...summary,
    balances: addBalances(withoutOld, transactionDelta(after)),
    version: summary.version + 1,
  };
}

export function applyTransactionDeleted(summary: SummaryState, tx: LedgerTransaction, seq: number): SummaryState {
  assertEditable(seq, summary);
  return {
    ...summary,
    balances: addBalances(summary.balances, transactionDelta(tx), -1),
    version: summary.version + 1,
  };
}

export interface SettleUpResult {
  summary: SummaryState;
  transfers: Transfer[];
  /** Rentang seq transaksi yang masuk putaran ini. */
  fromSeq: number;
  toSeq: number;
  /** Saldo yang di-settle (disimpan di dokumen putaran sebagai arsip). */
  settledBalances: Balances;
}

export function applySettleUp(summary: SummaryState, memberOrder: readonly string[]): SettleUpResult {
  if (isZeroBalances(summary.balances)) {
    throw new TallyError("nothing_to_settle", "Semua saldo sudah nol; tidak ada yang perlu di-settle.");
  }
  const transfers = settleBalances(summary.balances, memberOrder);
  return {
    transfers,
    fromSeq: summary.settledThroughSeq + 1,
    toSeq: summary.txSeq,
    settledBalances: summary.balances,
    summary: {
      ...summary,
      balances: {},
      settledThroughSeq: summary.txSeq,
      version: summary.version + 1,
    },
  };
}

/** Bagian dokumen grup yang menjaga aturan "grup tidak bisa ditutup selama ada transfer pending". */
export interface GroupCounters {
  status: "open" | "closed";
  pendingCount: number;
}

export function applySettlementsCreated(group: GroupCounters, count: number): GroupCounters {
  if (group.status === "closed") throw new TallyError("group_closed", "Grup sudah ditutup.");
  return { ...group, pendingCount: group.pendingCount + count };
}

export function applySettlementMarkedPaid(group: GroupCounters): GroupCounters {
  if (group.pendingCount <= 0) {
    throw new TallyError("invalid_state", "Penghitung transfer pending tidak konsisten.");
  }
  return { ...group, pendingCount: group.pendingCount - 1 };
}

export function applySettlementReopened(group: GroupCounters): GroupCounters {
  if (group.status === "closed") {
    throw new TallyError("group_closed", "Grup sudah ditutup; transfer tidak bisa dibuka ulang.");
  }
  return { ...group, pendingCount: group.pendingCount + 1 };
}

/**
 * Aturan produk 2 (diputuskan Juan 2026-10-29): yang berutang MENGKLAIM sudah transfer, penerima
 * MENGONFIRMASI (lunas) atau MENOLAK dengan alasan (kembali belum lunas). Penerima boleh langsung
 * menandai DITERIMA (mis. tunai). Admin bertindak sebagai penerima hanya bila penerima belum punya
 * akun (dijaga di server, policies). Fungsi ini hanya menjaga urutan status.
 */
export type SettlementAction = "claim" | "confirm" | "reject" | "receive" | "reopen";

const TRANSITIONS: Record<SettlementAction, { from: readonly SettlementStatus[]; to: SettlementStatus; refused: string }> = {
  claim: { from: ["pending"], to: "claimed", refused: "Transfer ini sudah ditandai dibayar atau sudah lunas." },
  confirm: { from: ["claimed"], to: "paid", refused: "Belum ada pembayaran yang perlu dikonfirmasi untuk transfer ini." },
  reject: { from: ["claimed"], to: "pending", refused: "Belum ada pembayaran yang bisa ditolak untuk transfer ini." },
  receive: { from: ["pending", "claimed"], to: "paid", refused: "Transfer ini sudah lunas." },
  reopen: { from: ["paid"], to: "pending", refused: "Transfer ini belum lunas, jadi tidak perlu dibuka lagi." },
};

export function settlementTransition(status: SettlementStatus, action: SettlementAction): SettlementStatus {
  const rule = TRANSITIONS[action];
  if (!rule.from.includes(status)) throw new TallyError("invalid_transition", rule.refused);
  return rule.to;
}

/** pendingCount menghitung transfer yang BELUM lunas (pending + claimed); hanya berubah saat masuk/keluar paid. */
export function applySettlementStatusChange(group: GroupCounters, from: SettlementStatus, to: SettlementStatus): GroupCounters {
  if (from !== "paid" && to === "paid") return applySettlementMarkedPaid(group);
  if (from === "paid" && to !== "paid") return applySettlementReopened(group);
  if (group.status === "closed") throw new TallyError("group_closed", "Grup sudah ditutup.");
  return group;
}

export type CloseCheck =
  | { ok: true }
  | { ok: false; reason: "already_closed" | "pending_transfers" | "unsettled_balances" };

export function canCloseGroup(group: GroupCounters, summary: Pick<SummaryState, "balances">): CloseCheck {
  if (group.status === "closed") return { ok: false, reason: "already_closed" };
  if (group.pendingCount > 0) return { ok: false, reason: "pending_transfers" };
  if (!isZeroBalances(summary.balances)) return { ok: false, reason: "unsettled_balances" };
  return { ok: true };
}
