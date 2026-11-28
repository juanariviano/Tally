import { ArrowLeftRightIcon, HouseIcon, ReceiptTextIcon, SettingsIcon, UsersRoundIcon } from "lucide-react";

/** Bagian-bagian halaman grup. Dipakai navigasi desktop dan bilah bawah ponsel. */
export interface GroupSection {
  slug: string;
  label: string;
  icon: typeof HouseIcon;
}

export const GROUP_TABS: GroupSection[] = [
  { slug: "", label: "Ringkasan", icon: HouseIcon },
  { slug: "transaksi", label: "Transaksi", icon: ReceiptTextIcon },
  { slug: "settle", label: "Settle up", icon: ArrowLeftRightIcon },
  { slug: "anggota", label: "Anggota", icon: UsersRoundIcon },
];

export const GROUP_SETTINGS: GroupSection = { slug: "pengaturan", label: "Pengaturan", icon: SettingsIcon };

/** `/groups/abc/transaksi/baru` → "abc". null bila bukan halaman grup. */
export function groupIdFromPath(pathname: string): string | null {
  return /^\/groups\/([^/]+)/.exec(pathname)?.[1] ?? null;
}

/** Bagian aktif: `/groups/abc/transaksi/baru` → "transaksi". */
export function activeSlug(pathname: string, groupId: string): string {
  const rest = pathname.slice(`/groups/${groupId}`.length).replace(/^\//, "");
  return rest.split("/")[0] ?? "";
}
