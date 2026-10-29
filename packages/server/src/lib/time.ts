import { Timestamp } from "firebase-admin/firestore";

const JAKARTA_DATE = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Jakarta",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Tanggal hari ini di zona Asia/Jakarta, format YYYY-MM-DD. */
export function todayInJakarta(now: Date = new Date()): string {
  return JAKARTA_DATE.format(now);
}

export function addDays(ts: Timestamp, days: number): Timestamp {
  return Timestamp.fromMillis(ts.toMillis() + days * 24 * 60 * 60 * 1000);
}

export function toIso(ts: Timestamp): string {
  return ts.toDate().toISOString();
}
