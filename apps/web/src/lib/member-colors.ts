/**
 * Setiap anggota punya warna identitas tetap (latar pucat + tinta gelap dari hue yang sama),
 * ditentukan urutan bergabungnya. 8 hue berselang ≥ 60° untuk anggota yang berdekatan.
 * Warna ini identitas, BUKAN data: tidak dipakai untuk menandai utang/piutang.
 */
import type { CSSProperties } from "react";

export const MEMBER_HUES = 8;

export function memberHueIndex(order: number): number {
  return ((order % MEMBER_HUES) + MEMBER_HUES) % MEMBER_HUES;
}

export function memberStyle(order: number): CSSProperties {
  const i = memberHueIndex(order);
  return { backgroundColor: `var(--member-${i}-bg)`, color: `var(--member-${i}-ink)` };
}

export function memberInkColor(order: number): string {
  return `var(--member-${memberHueIndex(order)}-ink)`;
}

/** "Budi Santoso" → "BS", "citra" → "C". */
export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const letters = parts.length >= 2 ? [parts[0]![0], parts[1]![0]] : [parts[0]?.[0] ?? "?"];
  return letters.join("").toUpperCase();
}
