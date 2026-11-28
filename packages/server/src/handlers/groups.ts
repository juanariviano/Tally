import {
  createGroupInputSchema,
  groupOnlyInputSchema,
  updateGroupInputSchema,
  type CallableOutput,
} from "@tally/core";
import { withErrors } from "../lib/errors";
import { parseInput } from "../lib/validate";
import { assertAuth, assertNotAnonymous } from "../policies";
import { closeGroup, createGroup, deleteGroup, updateGroup } from "../services/groups";
import { enforceRateLimit } from "../services/rateLimit";

export const createGroupHandler = withErrors("createGroup", async (request): Promise<CallableOutput<"createGroup">> => {
  const actor = assertAuth(request); // (a) identitas dari token
  assertNotAnonymous(actor);
  const input = parseInput(createGroupInputSchema, request.data); // (c) validasi Zod
  await enforceRateLimit(`create_group_${actor.uid}`, 20, 24 * 60 * 60, "Terlalu banyak grup dibuat hari ini. Coba lagi besok.");
  return createGroup(actor, input); // (d) transaksi Firestore di services/groups.ts
});

export const updateGroupHandler = withErrors("updateGroup", async (request): Promise<CallableOutput<"updateGroup">> => {
  const actor = assertAuth(request);
  const input = parseInput(updateGroupInputSchema, request.data);
  return updateGroup(actor, input); // (b) assertMember + assertAdmin di dalam transaksi
});

export const closeGroupHandler = withErrors("closeGroup", async (request): Promise<CallableOutput<"closeGroup">> => {
  const actor = assertAuth(request);
  const input = parseInput(groupOnlyInputSchema, request.data);
  return closeGroup(actor, input);
});

export const deleteGroupHandler = withErrors("deleteGroup", async (request): Promise<CallableOutput<"deleteGroup">> => {
  const actor = assertAuth(request);
  const input = parseInput(groupOnlyInputSchema, request.data);
  return deleteGroup(actor, input);
});
