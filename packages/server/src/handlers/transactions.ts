import {
  addTransactionInputSchema,
  deleteTransactionInputSchema,
  updateTransactionInputSchema,
  type CallableOutput,
} from "@tally/core";
import { withErrors } from "../lib/errors";
import { parseInput } from "../lib/validate";
import { assertAuth } from "../policies";
import { addTransaction, deleteTransaction, updateTransaction } from "../services/transactions";

export const addTransactionHandler = withErrors("addTransaction", async (request): Promise<CallableOutput<"addTransaction">> => {
  const actor = assertAuth(request); // (a)
  const input = parseInput(addTransactionInputSchema, request.data); // (c)
  return addTransaction(actor, input); // (b) + (d): services/transactions.ts
});

export const updateTransactionHandler = withErrors(
  "updateTransaction",
  async (request): Promise<CallableOutput<"updateTransaction">> => {
    const actor = assertAuth(request);
    const input = parseInput(updateTransactionInputSchema, request.data);
    return updateTransaction(actor, input);
  },
);

export const deleteTransactionHandler = withErrors(
  "deleteTransaction",
  async (request): Promise<CallableOutput<"deleteTransaction">> => {
    const actor = assertAuth(request);
    const input = parseInput(deleteTransactionInputSchema, request.data);
    return deleteTransaction(actor, input);
  },
);
