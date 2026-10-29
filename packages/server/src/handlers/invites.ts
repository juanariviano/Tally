import {
  createInviteInputSchema,
  groupOnlyInputSchema,
  joinGroupInputSchema,
  previewInviteInputSchema,
  revokeInviteInputSchema,
  type CallableOutput,
} from "@tally/core";
import type { ApiRequest } from "../http";
import { withErrors } from "../lib/errors";
import { shortHash } from "../lib/tokens";
import { parseInput } from "../lib/validate";
import { assertAuth } from "../policies";
import { createInvite, joinGroup, listInvites, previewInvite, revokeInvite } from "../services/invites";
import { enforceRateLimit } from "../services/rateLimit";

const clientIp = (request: ApiRequest) => request.ip;

export const createInviteHandler = withErrors("createInvite", async (request): Promise<CallableOutput<"createInvite">> => {
  const actor = assertAuth(request);
  const input = parseInput(createInviteInputSchema, request.data);
  await enforceRateLimit(`invite_${actor.uid}`, 50, 24 * 60 * 60, "Terlalu banyak undangan dibuat hari ini.");
  return createInvite(actor, input);
});

export const revokeInviteHandler = withErrors("revokeInvite", async (request): Promise<CallableOutput<"revokeInvite">> => {
  const actor = assertAuth(request);
  const input = parseInput(revokeInviteInputSchema, request.data);
  return revokeInvite(actor, input);
});

export const listInvitesHandler = withErrors("listInvites", async (request): Promise<CallableOutput<"listInvites">> => {
  const actor = assertAuth(request);
  const input = parseInput(groupOnlyInputSchema, request.data);
  return listInvites(actor, input);
});

/** Tanpa login (agar pengunjung tautan tidak otomatis dibuatkan akun tamu); dibatasi per IP. */
export const previewInviteHandler = withErrors("previewInvite", async (request): Promise<CallableOutput<"previewInvite">> => {
  const input = parseInput(previewInviteInputSchema, request.data);
  await enforceRateLimit(`preview_ip_${shortHash(clientIp(request))}`, 60, 60 * 60, "Terlalu banyak percobaan. Coba lagi nanti.");
  return previewInvite(input);
});

/** Tamu anonim boleh memanggil ini. Dibatasi per akun dan per IP (CLAUDE.md §7). */
export const joinGroupHandler = withErrors("joinGroup", async (request): Promise<CallableOutput<"joinGroup">> => {
  const actor = assertAuth(request);
  const input = parseInput(joinGroupInputSchema, request.data);
  await enforceRateLimit(`join_uid_${actor.uid}`, 10, 60 * 60, "Terlalu banyak percobaan bergabung. Coba lagi nanti.");
  await enforceRateLimit(`join_ip_${shortHash(clientIp(request))}`, 30, 60 * 60, "Terlalu banyak percobaan dari jaringan ini. Coba lagi nanti.");
  return joinGroup(actor, input);
});
