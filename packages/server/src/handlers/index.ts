/**
 * Tabel endpoint: POST /api/<nama> → handler. `satisfies` memastikan SETIAP nama di
 * `CallableMap` (@tally/core) punya handler, dan tidak ada handler tanpa kontrak.
 *
 * Pola setiap handler (CLAUDE.md §2.4):
 *   (a) assertAuth(request)    → identitas dari token terverifikasi (http.ts)
 *   (c) parseInput(schema, …)  → validasi Zod
 *   (b)+(d) services/*         → keanggotaan & peran diperiksa di dalam runTransaction
 */
import type { CallableName } from "@tally/core";
import type { ApiHandler } from "../http";
import { registerDeviceHandler, unregisterDeviceHandler } from "./devices";
import { closeGroupHandler, createGroupHandler, deleteGroupHandler, updateGroupHandler } from "./groups";
import { createInviteHandler, joinGroupHandler, listInvitesHandler, previewInviteHandler, revokeInviteHandler } from "./invites";
import { addMemberHandler, updateMemberHandler } from "./members";
import { markNotificationReadHandler } from "./notifications";
import { scanReceiptHandler } from "./receipts";
import {
  attachSettlementProofHandler,
  confirmSettlementHandler,
  markSettlementPaidHandler,
  rejectSettlementHandler,
  reopenSettlementHandler,
  sendSettlementReminderHandler,
  settleUpHandler,
} from "./settlements";
import { addTransactionHandler, deleteTransactionHandler, updateTransactionHandler } from "./transactions";

export const HANDLERS = {
  createGroup: createGroupHandler,
  updateGroup: updateGroupHandler,
  closeGroup: closeGroupHandler,
  deleteGroup: deleteGroupHandler,
  addMember: addMemberHandler,
  updateMember: updateMemberHandler,
  createInvite: createInviteHandler,
  revokeInvite: revokeInviteHandler,
  listInvites: listInvitesHandler,
  previewInvite: previewInviteHandler,
  joinGroup: joinGroupHandler,
  addTransaction: addTransactionHandler,
  updateTransaction: updateTransactionHandler,
  deleteTransaction: deleteTransactionHandler,
  settleUp: settleUpHandler,
  markSettlementPaid: markSettlementPaidHandler,
  confirmSettlement: confirmSettlementHandler,
  rejectSettlement: rejectSettlementHandler,
  reopenSettlement: reopenSettlementHandler,
  attachSettlementProof: attachSettlementProofHandler,
  sendSettlementReminder: sendSettlementReminderHandler,
  markNotificationRead: markNotificationReadHandler,
  registerDevice: registerDeviceHandler,
  unregisterDevice: unregisterDeviceHandler,
  scanReceipt: scanReceiptHandler,
} satisfies Record<CallableName, ApiHandler>;
