/**
 * Log terstruktur satu baris JSON per kejadian (dibaca Vercel Logs, bisa difilter per field).
 * Pengganti `firebase-functions/logger`. Error diubah jadi teks + stack agar tidak hilang saat
 * di-JSON-kan. Jangan pernah mencatat token, kunci API, atau isi gambar.
 */
type Severity = "INFO" | "WARNING" | "ERROR";

function serialize(value: unknown): unknown {
  if (value instanceof Error) return { name: value.name, message: value.message, stack: value.stack };
  return value;
}

function write(severity: Severity, message: string, data?: Record<string, unknown>) {
  const fields = Object.fromEntries(Object.entries(data ?? {}).map(([k, v]) => [k, serialize(v)]));
  const line = JSON.stringify({ severity, message, ...fields });
  if (severity === "ERROR") console.error(line);
  else if (severity === "WARNING") console.warn(line);
  else console.log(line);
}

export const logger = {
  info: (message: string, data?: Record<string, unknown>) => write("INFO", message, data),
  warn: (message: string, data?: Record<string, unknown>) => write("WARNING", message, data),
  error: (message: string, data?: Record<string, unknown>) => write("ERROR", message, data),
};
