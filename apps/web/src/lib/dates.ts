/** Format tanggal Bahasa Indonesia, zona Asia/Jakarta. */

const TZ = "Asia/Jakarta";

const dayMonth = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", timeZone: TZ });
const dayMonthYear = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: TZ });
const weekdayDayMonth = new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", timeZone: TZ });
const timeFmt = new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: TZ });
const isoDate = new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", timeZone: TZ });

export function todayIso(now: Date = new Date()): string {
  return isoDate.format(now);
}

/** "2026-10-12" → Date (tengah hari WIB, aman dari pergeseran zona). */
function fromIso(iso: string): Date {
  return new Date(`${iso}T12:00:00+07:00`);
}

/** Untuk judul kelompok di daftar transaksi: "Hari ini", "Kemarin", "Senin, 12 Oktober". */
export function formatDayHeading(iso: string, now: Date = new Date()): string {
  const today = todayIso(now);
  const yesterday = todayIso(new Date(now.getTime() - 24 * 60 * 60 * 1000));
  if (iso === today) return "Hari ini";
  if (iso === yesterday) return "Kemarin";
  return weekdayDayMonth.format(fromIso(iso));
}

export function formatShortDate(iso: string, now: Date = new Date()): string {
  const date = fromIso(iso);
  return date.getFullYear() === now.getFullYear() ? dayMonth.format(date) : dayMonthYear.format(date);
}

export function formatDateTime(date: Date): string {
  return `${dayMonth.format(date)}, ${timeFmt.format(date)}`;
}

/** "baru saja", "5 menit lalu", "3 jam lalu", lalu tanggal. */
export function formatRelative(date: Date, now: Date = new Date()): string {
  const diff = Math.max(0, now.getTime() - date.getTime());
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 1) return "baru saja";
  if (minutes < 60) return `${minutes} menit lalu`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} jam lalu`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} hari lalu`;
  return dayMonthYear.format(date);
}
