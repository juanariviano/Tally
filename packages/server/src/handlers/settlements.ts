import {
  attachProofInputSchema,
  markSettlementPaidInputSchema,
  rejectSettlementInputSchema,
  reopenSettlementInputSchema,
  settlementOnlyInputSchema,
  settleUpInputSchema,
  type CallableOutput,
} from "@tally/core";
import { withErrors } from "../lib/errors";
import { parseInput } from "../lib/validate";
import { assertAuth } from "../policies";
import { sendSettlementReminder } from "../services/reminders";
import {
  attachSettlementProof,
  confirmSettlement,
  markSettlementPaid,
  rejectSettlement,
  reopenSettlement,
  settleUp,
} from "../services/settlements";

export const settleUpHandler = withErrors("settleUp", async (request): Promise<CallableOutput<"settleUp">> => {
  const actor = assertAuth(request);
  const input = parseInput(settleUpInputSchema, request.data);
  return settleUp(actor, input);
});

export const markSettlementPaidHandler = withErrors(
  "markSettlementPaid",
  async (request): Promise<CallableOutput<"markSettlementPaid">> => {
    const actor = assertAuth(request);
    const input = parseInput(markSettlementPaidInputSchema, request.data);
    return markSettlementPaid(actor, input);
  },
);

export const confirmSettlementHandler = withErrors(
  "confirmSettlement",
  async (request): Promise<CallableOutput<"confirmSettlement">> => {
    const actor = assertAuth(request); // (a)
    const input = parseInput(settlementOnlyInputSchema, request.data); // (c)
    return confirmSettlement(actor, input); // (b) penerima/admin wakil + (d) transaksi: services/settlements.ts
  },
);

export const rejectSettlementHandler = withErrors(
  "rejectSettlement",
  async (request): Promise<CallableOutput<"rejectSettlement">> => {
    const actor = assertAuth(request);
    const input = parseInput(rejectSettlementInputSchema, request.data); // alasan wajib
    return rejectSettlement(actor, input);
  },
);

export const reopenSettlementHandler = withErrors(
  "reopenSettlement",
  async (request): Promise<CallableOutput<"reopenSettlement">> => {
    const actor = assertAuth(request);
    const input = parseInput(reopenSettlementInputSchema, request.data);
    return reopenSettlement(actor, input);
  },
);

export const attachSettlementProofHandler = withErrors(
  "attachSettlementProof",
  async (request): Promise<CallableOutput<"attachSettlementProof">> => {
    const actor = assertAuth(request);
    const input = parseInput(attachProofInputSchema, request.data);
    return attachSettlementProof(actor, input);
  },
);

export const sendSettlementReminderHandler = withErrors(
  "sendSettlementReminder",
  async (request): Promise<CallableOutput<"sendSettlementReminder">> => {
    const actor = assertAuth(request);
    const input = parseInput(settlementOnlyInputSchema, request.data);
    return sendSettlementReminder(actor, input);
  },
);
