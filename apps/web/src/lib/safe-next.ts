/** Hanya izinkan redirect ke path internal (cegah open redirect lewat ?next=https://...). */
export function safeNext(value: string | null | undefined, fallback = "/groups"): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return fallback;
  return value;
}
