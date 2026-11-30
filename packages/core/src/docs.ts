/**
 * Bentuk dokumen Firestore (lihat CLAUDE.md §6). `TS` adalah tipe Timestamp, karena SDK
 * klien (`firebase/firestore`) dan Admin SDK (`firebase-admin/firestore`) punya kelas
 * Timestamp yang berbeda. Semua nominal = integer rupiah.
 *
 * Hanya Cloud Functions yang menulis dokumen-dokumen ini (kecuali users/{uid}.name).
 */
import type { Balances } from "./balances";
import type { TransactionCategory } from "./constants";
import type { Allocation } from "./money";
import type { PaymentMethod } from "./schemas";
import type { SplitSpec } from "./split";

export type GroupStatus = "open" | "closed";
export type MemberRole = "admin" | "member";
/**
 * pending = belum dibayar · claimed = yang berutang bilang sudah transfer, menunggu konfirmasi
 * penerima · paid = lunas (dikonfirmasi penerima, atau admin bila penerima belum punya akun).
 */
export type SettlementStatus = "pending" | "claimed" | "paid";

/** users/{uid} */
export interface UserDoc<TS> {
  name: string;
  createdAt: TS;
}

/** users/{uid}/devices/{deviceId} — token FCM, ditulis lewat callable registerDevice. */
export interface DeviceDoc<TS> {
  token: string;
  createdAt: TS;
  updatedAt: TS;
}

/** groups/{groupId} */
export interface GroupDoc<TS> {
  name: string;
  ownerMemberId: string;
  status: GroupStatus;
  /** uid anggota yang sudah punya akun (dipakai rules dan query "grup saya"). */
  memberUids: string[];
  /** uid admin (dipakai firestore.rules untuk bukti bayar). */
  adminUids: string[];
  /** Jumlah settlement berstatus pending (invarian 9). */
  pendingCount: number;
  currentRound: string | null;
  roundCount: number;
  memberCount: number;
  nextMemberOrder: number;
  /** 0 = pengingat otomatis mati. */
  reminderIntervalDays: number;
  createdBy: string;
  createdAt: TS;
  updatedAt: TS;
  closedAt: TS | null;
  /**
   * Hanya ada setelah grup ditutup. false = foto bukti bayar belum selesai dihapus (cron
   * melanjutkan), true = sudah bersih. Riwayat transaksi & transfer tidak ikut dihapus.
   */
  proofsPurged?: boolean;
}

/** groups/{groupId}/members/{memberId} */
export interface MemberDoc<TS> {
  /** null = nama yang ditambahkan admin dan belum diklaim lewat tautan. */
  uid: string | null;
  displayName: string;
  role: MemberRole;
  /** Urutan bergabung; tie-break pembulatan. */
  order: number;
  createdAt: TS;
  joinedAt: TS | null;
  paymentMethods: PaymentMethod[];
  /** Diisi sendiri untuk WhatsApp manual dan dibagikan hanya ke anggota grup ini. */
  whatsAppPhone?: string | null;
}

/** groups/{groupId}/invites/{tokenHash} — tidak pernah bisa dibaca klien. */
export interface InviteDoc<TS> {
  tokenHash: string;
  memberId: string | null;
  /** Untuk tautan klaim, UID saat tautan dibuat. Null = nama belum diklaim. */
  claimFromUid?: string | null;
  singleUse: boolean;
  expiresAt: TS;
  revoked: boolean;
  uses: number;
  createdBy: string;
  createdAt: TS;
  lastUsedAt: TS | null;
  usedBy: string | null;
}

/** groups/{groupId}/transactions/{txId} — txId = clientRequestId (idempoten). */
export interface TransactionDoc<TS> {
  title: string;
  total: number;
  payers: Allocation[];
  splits: Allocation[];
  /** Spesifikasi split asli, agar bisa diedit dengan mode yang sama. */
  split: SplitSpec;
  /** Nomor urut di grup; transaksi dengan seq ≤ summary.settledThroughSeq sudah masuk putaran. */
  seq: number;
  category: TransactionCategory;
  /** Tanggal kejadian (YYYY-MM-DD, zona Asia/Jakarta). */
  occurredAt: string;
  note: string | null;
  createdBy: string;
  createdByMember: string;
  createdAt: TS;
  updatedAt: TS;
  updatedBy: string;
  version: number;
  deleted: boolean;
  deletedAt: TS | null;
  deletedBy: string | null;
}

/** groups/{groupId}/transactions/{txId}/history/{id} — catatan riwayat ubah/hapus. */
export interface TransactionHistoryDoc<TS> {
  action: "update" | "delete";
  byUid: string;
  byMember: string;
  at: TS;
  reason: string | null;
  before: Pick<TransactionDoc<TS>, "title" | "total" | "payers" | "splits" | "split" | "category" | "occurredAt" | "note">;
}

/** groups/{groupId}/summary/balances */
export interface SummaryDoc<TS> {
  balances: Balances;
  txSeq: number;
  settledThroughSeq: number;
  version: number;
  updatedAt: TS;
}

/** groups/{groupId}/rounds/{roundId} */
export interface RoundDoc<TS> {
  number: number;
  createdBy: string;
  createdByMember: string;
  createdAt: TS;
  fromSeq: number;
  toSeq: number;
  transferCount: number;
  totalAmount: number;
  balances: Balances;
}

/** groups/{groupId}/settlements/{id} */
export interface SettlementDoc<TS> {
  roundId: string;
  roundNumber: number;
  fromMember: string;
  toMember: string;
  /** uid pihak transfer saat ini (diperbarui saat nama diklaim); dipakai firestore.rules (bukti bayar). */
  fromUid: string | null;
  toUid: string | null;
  amount: number;
  status: SettlementStatus;
  createdAt: TS;
  /** Yang membuat status jadi `paid`: penerima (konfirmasi/terima langsung) atau admin wakil penerima. */
  markedBy: string | null;
  markedByMember: string | null;
  markedAt: TS | null;
  /** true = dikonfirmasi admin atas nama penerima yang belum punya akun. */
  confirmedByAdmin: boolean;
  /** Klaim "sudah transfer" oleh yang berutang; null bila belum ada atau sudah ditolak. */
  claimedBy: string | null;
  claimedByMember: string | null;
  claimedAt: TS | null;
  /** Penolakan klaim terakhir oleh penerima (alasan wajib). */
  rejectedBy: string | null;
  rejectedByMember: string | null;
  rejectNote: string | null;
  rejectedAt: TS | null;
  note: string | null;
  /** Ada foto bukti di settlementProofs/{id} (dokumen terpisah, agar daftar transfer tetap ringan). */
  hasProof: boolean;
  reopenedBy: string | null;
  reopenNote: string | null;
  reopenedAt: TS | null;
  nextReminderAt: TS | null;
  reminderCount: number;
  lastRemindedAt: TS | null;
  lastReminderAttemptAt?: TS;
}

/**
 * groups/{groupId}/settlementProofs/{settlementId} — foto bukti bayar (ADR 0009, tanpa Cloud Storage).
 * Dibaca HANYA oleh pembayar, penerima, dan admin (firestore.rules); ditulis hanya oleh server.
 * `TBytes` = Buffer di server, `Bytes` di SDK web.
 */
export interface SettlementProofDoc<TS, TBytes> {
  data: TBytes;
  mimeType: string;
  size: number;
  uploadedBy: string;
  uploadedByMember: string;
  uploadedAt: TS;
}

/** groups/{groupId}/reminders/{id} */
export interface ReminderDoc<TS> {
  settlementId: string;
  toMember: string;
  channel: "fcm" | "email" | "tally" | "none";
  /** null = dikirim otomatis oleh fungsi terjadwal. */
  byUid: string | null;
  sentAt: TS;
  delivered: number;
  inApp?: boolean;
  push?: number;
}

/** users/{uid}/notifications/{id} — kotak masuk pribadi akun. */
export interface NotificationDoc<TS> {
  title: string;
  body: string;
  path: string;
  createdAt: TS;
  readAt: TS | null;
}
