const BASE_URL = "https://tally.invalid";

/** Validasi tujuan setelah normalisasi URL oleh browser. */
export function safeNext(value: string | null | undefined, fallback = "/groups"): string {
  if (!value?.startsWith("/") || value.startsWith("//")) return fallback;
  try {
    const url = new URL(value, BASE_URL);
    if (url.origin !== BASE_URL || url.pathname.startsWith("//")) return fallback;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return fallback;
  }
}
