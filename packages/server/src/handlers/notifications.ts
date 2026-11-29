import { markNotificationReadInputSchema, type CallableOutput } from "@tally/core";
import { Timestamp } from "firebase-admin/firestore";
import { db } from "../lib/admin";
import { ApiError, withErrors } from "../lib/errors";
import { notificationsCol } from "../lib/refs";
import { parseInput } from "../lib/validate";
import { assertAuth } from "../policies";

export const markNotificationReadHandler = withErrors(
  "markNotificationRead",
  async (request): Promise<CallableOutput<"markNotificationRead">> => {
    const actor = assertAuth(request);
    const { notificationId } = parseInput(markNotificationReadInputSchema, request.data);
    const ref = notificationsCol(actor.uid).doc(notificationId);
    await db().runTransaction(async (t) => {
      const snap = await t.get(ref);
      if (!snap.exists) throw new ApiError("not-found", "Notifikasi tidak ditemukan.");
      if (!snap.get("readAt")) t.update(ref, { readAt: Timestamp.now() });
    });
    return { ok: true };
  },
);
