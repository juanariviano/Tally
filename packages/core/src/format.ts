/**
 * Format dan parsing nominal rupiah untuk antarmuka berbahasa Indonesia.
 * Formatnya `Rp1.250.000` (titik sebagai pemisah ribuan, tanpa spasi, tanpa desimal).
 */

export function groupThousands(value: number): string {
  return Math.trunc(Math.abs(value))
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

export function formatRupiah(value: number): string {
  return `${value < 0 ? "-" : ""}Rp${groupThousands(value)}`;
}

/** `+Rp50.000` untuk positif, `-Rp50.000` untuk negatif, `Rp0` untuk nol. */
export function formatRupiahSigned(value: number): string {
  return value > 0 ? `+${formatRupiah(value)}` : formatRupiah(value);
}

const SUFFIX_MULTIPLIER: Record<string, bigint> = {
  rb: 1_000n,
  ribu: 1_000n,
  k: 1_000n,
  jt: 1_000_000n,
  juta: 1_000_000n,
};

/** Memecah bagian angka menjadi digit dan jumlah angka desimal, atau null bila formatnya ambigu. */
function parseNumberPart(text: string): { digits: string; decimals: number } | null {
  // 85000
  if (/^\d+$/.test(text)) return { digits: text, decimals: 0 };
  // 1.250.000 atau 1,250,000 (pemisah ribuan)
  if (/^\d{1,3}(\.\d{3})+$/.test(text) || /^\d{1,3}(,\d{3})+$/.test(text)) {
    return { digits: text.replace(/[.,]/g, ""), decimals: 0 };
  }
  // 12.500,00 (format Indonesia lengkap dengan desimal)
  const full = /^(\d{1,3}(?:\.\d{3})*),(\d{1,2})$/.exec(text);
  if (full) return { digits: full[1]!.replace(/\./g, "") + full[2]!, decimals: full[2]!.length };
  // 1,5 atau 1.5 (desimal pendek, lazim sebelum "jt"/"rb")
  const short = /^(\d+)[.,](\d{1,2})$/.exec(text);
  if (short) return { digits: short[1]! + short[2]!, decimals: short[2]!.length };
  return null;
}

/**
 * Mengubah teks seperti "85rb", "1,5jt", "Rp1.250.000", "150k" menjadi integer rupiah.
 * Mengembalikan null bila teks tidak bisa dibaca atau hasilnya bukan rupiah bulat.
 */
export function parseRupiahInput(text: string): number | null {
  let s = text.trim().toLowerCase().replace(/\s+/g, "");
  if (s.startsWith("rp.")) s = s.slice(3);
  else if (s.startsWith("rp")) s = s.slice(2);

  const match = /^([\d.,]+)(rb|ribu|k|jt|juta)?$/.exec(s);
  if (!match) return null;

  const parts = parseNumberPart(match[1]!);
  if (!parts) return null;

  const multiplier = match[2] ? SUFFIX_MULTIPLIER[match[2]]! : 1n;
  const scaled = BigInt(parts.digits) * multiplier;
  const divisor = 10n ** BigInt(parts.decimals);
  if (scaled % divisor !== 0n) return null; // hasilnya pecahan rupiah

  const value = scaled / divisor;
  if (value > BigInt(Number.MAX_SAFE_INTEGER)) return null;
  return Number(value);
}

const SUFFIX_WORDS = new Set(["rb", "ribu", "k", "jt", "juta"]);
const CURRENCY_WORDS = new Set(["rp", "rp."]);

/**
 * "Ketik satu kalimat": memisahkan judul dan nominal dari teks bebas.
 * Contoh: "Nasi padang 85rb" → { title: "Nasi padang", amount: 85000 }.
 * Nominal yang ditandai (Rp…, …rb, …jt) diutamakan; angka polos dianggap nominal
 * hanya bila ≥ 1.000 (supaya "2 orang" tidak terbaca sebagai Rp2).
 */
export function parseQuickEntry(text: string): { title: string; amount: number | null } {
  const tokens = text.trim().split(/\s+/).filter(Boolean);
  type Candidate = { start: number; end: number; value: number; marked: boolean };
  const candidates: Candidate[] = [];

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i]!;
    const lower = token.toLowerCase();
    const next = tokens[i + 1]?.toLowerCase();

    if (CURRENCY_WORDS.has(lower) && next !== undefined) {
      const value = parseRupiahInput(`${token}${tokens[i + 1]}`);
      if (value !== null) candidates.push({ start: i, end: i + 1, value, marked: true });
      continue;
    }
    if (next !== undefined && SUFFIX_WORDS.has(next)) {
      const value = parseRupiahInput(`${token}${next}`);
      if (value !== null) {
        candidates.push({ start: i, end: i + 1, value, marked: true });
        continue;
      }
    }
    const value = parseRupiahInput(token);
    if (value !== null) {
      const marked = /^rp/i.test(token) || /(rb|ribu|k|jt|juta)$/i.test(token);
      if (marked || value >= 1_000) candidates.push({ start: i, end: i, value, marked });
    }
  }

  const chosen = candidates.filter((c) => c.marked).at(-1) ?? candidates.at(-1);
  if (!chosen) return { title: tokens.join(" "), amount: null };

  const title = tokens.filter((_, i) => i < chosen.start || i > chosen.end).join(" ");
  return { title, amount: chosen.value };
}
