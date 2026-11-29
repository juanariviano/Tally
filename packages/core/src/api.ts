/**
 * Kontrak endpoint API (gaya RPC, "callable"): nama → { input, output }. Dipakai klien untuk
 * memanggil server dengan tipe yang benar, dan oleh packages/server sebagai tipe nilai kembalian.
 * Semua waktu dikirim sebagai string ISO 8601 (JSON tidak punya tipe Timestamp).
 */
import type {
  AddMemberInput,
  AddTransactionInput,
  AttachProofInput,
  CreateGroupInput,
  CreateInviteInput,
  DeleteTransactionInput,
  GroupOnlyInput,
  JoinGroupInput,
  MarkNotificationReadInput,
  MarkSettlementPaidInput,
  PreviewInviteInput,
  RegisterDeviceInput,
  RejectSettlementInput,
  ReopenSettlementInput,
  RevokeInviteInput,
  ScanReceiptInput,
  ScannedReceipt,
  SettlementOnlyInput,
  SettleUpInput,
  UnregisterDeviceInput,
  UpdateGroupInput,
  UpdateMemberInput,
  UpdateTransactionInput,
} from "./schemas";

export interface ReminderResult {
  inApp: boolean;
  push: number;
}

export interface InviteSummary {
  inviteId: string;
  memberId: string | null;
  memberName: string | null;
  singleUse: boolean;
  uses: number;
  revoked: boolean;
  expired: boolean;
  createdAt: string;
  expiresAt: string;
}

export interface InvitePreview {
  groupName: string;
  groupStatus: "open" | "closed";
  inviterName: string | null;
  /** Untuk tautan klaim: nama yang akan diklaim. */
  memberName: string | null;
  memberCount: number;
  expiresAt: string;
}

export interface ScanReceiptResult {
  receipt: ScannedReceipt;
  issues: string[];
  needsReview: boolean;
  /** Sisa kuota scan hari ini untuk pengguna ini. */
  remainingToday: number;
}

export interface CallableMap {
  createGroup: { input: CreateGroupInput; output: { groupId: string; memberId: string; duplicate: boolean } };
  updateGroup: { input: UpdateGroupInput; output: { ok: true } };
  closeGroup: { input: GroupOnlyInput; output: { ok: true } };
  deleteGroup: { input: GroupOnlyInput; output: { ok: true } };
  addMember: { input: AddMemberInput; output: { memberId: string } };
  updateMember: { input: UpdateMemberInput; output: { ok: true } };
  createInvite: { input: CreateInviteInput; output: { inviteId: string; token: string; expiresAt: string } };
  revokeInvite: { input: RevokeInviteInput; output: { ok: true } };
  listInvites: { input: GroupOnlyInput; output: { invites: InviteSummary[] } };
  previewInvite: { input: PreviewInviteInput; output: InvitePreview };
  joinGroup: { input: JoinGroupInput; output: { groupId: string; memberId: string; alreadyMember: boolean } };
  addTransaction: { input: AddTransactionInput; output: { transactionId: string; seq: number; duplicate: boolean } };
  updateTransaction: { input: UpdateTransactionInput; output: { transactionId: string; version: number } };
  deleteTransaction: { input: DeleteTransactionInput; output: { ok: true; alreadyDeleted: boolean } };
  settleUp: { input: SettleUpInput; output: { roundId: string; transferCount: number; duplicate: boolean } };
  /** Yang berutang → klaim (`claimed`); penerima/admin wakil → langsung lunas (`paid`). */
  markSettlementPaid: { input: MarkSettlementPaidInput; output: { ok: true; status: "claimed" | "paid"; alreadyPaid: boolean } };
  confirmSettlement: { input: SettlementOnlyInput; output: { ok: true; alreadyPaid: boolean } };
  rejectSettlement: { input: RejectSettlementInput; output: { ok: true } };
  reopenSettlement: { input: ReopenSettlementInput; output: { ok: true } };
  attachSettlementProof: { input: AttachProofInput; output: { ok: true } };
  sendSettlementReminder: { input: SettlementOnlyInput; output: ReminderResult };
  markNotificationRead: { input: MarkNotificationReadInput; output: { ok: true } };
  registerDevice: { input: RegisterDeviceInput; output: { ok: true } };
  unregisterDevice: { input: UnregisterDeviceInput; output: { ok: true } };
  scanReceipt: { input: ScanReceiptInput; output: ScanReceiptResult };
}

export type CallableName = keyof CallableMap;
export type CallableInput<N extends CallableName> = CallableMap[N]["input"];
export type CallableOutput<N extends CallableName> = CallableMap[N]["output"];

/** Semua endpoint: POST {API_BASE_PATH}/{nama} (apps/web/src/app/api/[fn]/route.ts). */
export const API_BASE_PATH = "/api";
