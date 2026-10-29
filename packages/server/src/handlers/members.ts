import { addMemberInputSchema, updateMemberInputSchema, type CallableOutput } from "@tally/core";
import { withErrors } from "../lib/errors";
import { parseInput } from "../lib/validate";
import { assertAuth } from "../policies";
import { addMember, updateMember } from "../services/members";

export const addMemberHandler = withErrors("addMember", async (request): Promise<CallableOutput<"addMember">> => {
  const actor = assertAuth(request);
  const input = parseInput(addMemberInputSchema, request.data);
  return addMember(actor, input);
});

export const updateMemberHandler = withErrors("updateMember", async (request): Promise<CallableOutput<"updateMember">> => {
  const actor = assertAuth(request);
  const input = parseInput(updateMemberInputSchema, request.data);
  return updateMember(actor, input);
});
