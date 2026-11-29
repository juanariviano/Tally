import { ArrowLeftRightIcon, HouseIcon, ReceiptTextIcon, SettingsIcon, UsersRoundIcon } from "lucide-react";

/** Tujuan navigasi halaman grup. */
export interface GroupSection {
  slug: string;
  label: string;
  icon: typeof HouseIcon;
}

export const GROUP_ACTIVITY: GroupSection[] = [
  { slug: "", label: "Ringkasan", icon: HouseIcon },
  { slug: "transaksi", label: "Transaksi", icon: ReceiptTextIcon },
  { slug: "settle", label: "Pelunasan", icon: ArrowLeftRightIcon },
];

export const GROUP_MEMBERS: GroupSection = { slug: "anggota", label: "Anggota", icon: UsersRoundIcon };

export const GROUP_DETAILS: GroupSection[] = [
  GROUP_MEMBERS,
  { slug: "pengaturan", label: "Pengaturan", icon: SettingsIcon },
];

export const GROUP_TABS = [...GROUP_ACTIVITY, ...GROUP_DETAILS];

/** `/groups/abc/transaksi/baru` → "abc". null bila bukan halaman grup. */
export function groupIdFromPath(pathname: string): string | null {
  return /^\/groups\/([^/]+)/.exec(pathname)?.[1] ?? null;
}

/** Bagian aktif: `/groups/abc/transaksi/baru` → "transaksi". */
export function activeSlug(pathname: string, groupId: string): string {
  const rest = pathname.slice(`/groups/${groupId}`.length).replace(/^\//, "");
  return rest.split("/")[0] ?? "";
}
