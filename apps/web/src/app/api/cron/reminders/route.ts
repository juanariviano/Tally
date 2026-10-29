import { connection } from "next/server";
import { handleReminderCron } from "@tally/server";

/**
 * Pengingat transfer pending, dipanggil Vercel Cron sekali sehari (apps/web/vercel.json).
 * Vercel mengirim `Authorization: Bearer <CRON_SECRET>`; tanpa itu permintaan ditolak 401.
 */
export async function GET(request: Request) {
  await connection(); // jangan pernah dirender saat build (Cache Components)
  return handleReminderCron(request);
}

export const maxDuration = 300;
