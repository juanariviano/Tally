import { TRANSACTION_CATEGORIES, type SplitSpec } from "@tally/core";

interface NamedMember {
  displayName: string;
}

export function categoryLabel(id: string): string {
  return TRANSACTION_CATEGORIES.find((c) => c.id === id)?.label ?? "Lainnya";
}

/** Ringkasan cara bagi dalam satu frasa pendek, mis. "Bagi rata 4 orang". */
export function describeSplit(split: SplitSpec, totalMembers: number, names: Map<string, NamedMember>): string {
  switch (split.mode) {
    case "self":
      return "Bayar sendiri";
    case "equal":
      return split.memberIds.length === totalMembers ? "Bagi rata semua" : `Bagi rata ${split.memberIds.length} orang`;
    case "specific":
      return `Untuk ${names.get(split.memberId)?.displayName ?? "anggota"}`;
    case "exact":
      return "Nominal per orang";
    case "itemized":
      return `Rincian struk · ${split.items.length} item`;
  }
}

/** "Budi" / "Budi & Citra" / "Budi +2" */
export function describePayers(payers: { memberId: string }[], names: Map<string, NamedMember>, meId?: string | null): string {
  const label = (id: string) => (id === meId ? "Kamu" : (names.get(id)?.displayName ?? "Anggota"));
  if (payers.length === 0) return "-";
  if (payers.length === 1) return label(payers[0]!.memberId);
  if (payers.length === 2) return `${label(payers[0]!.memberId)} & ${label(payers[1]!.memberId)}`;
  return `${label(payers[0]!.memberId)} +${payers.length - 1}`;
}
