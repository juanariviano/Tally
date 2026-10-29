"use client";

import { cn } from "cn";
import { ChevronsUpDownIcon, LayersIcon, UserRoundIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { LogoMark } from "@/components/brand/logo";
import { MemberAvatar } from "@/components/members/member-avatar";
import { useAuth } from "@/hooks/use-auth";
import { useMyGroups } from "@/hooks/use-my-groups";
import { initials } from "@/lib/member-colors";
import { activeSlug, GROUP_SETTINGS, GROUP_TABS, groupIdFromPath } from "./group-nav";

const OTHER_GROUPS_SHOWN = 5;

/**
 * Sidebar desktop (≥ lg): nama grup aktif + menu grup, daftar grup lain, dan akun.
 * Pemeriksaan di sini hanya untuk tampilan; akses data tetap dijaga security rules.
 *
 * Biaya: memakai query "grup saya" yang SAMA dengan halaman Grup saya (maks 50 dokumen).
 * SDK Firestore berbagi satu listener untuk query identik, jadi di halaman itu tidak ada
 * pembacaan tambahan; di halaman grup ada satu listener ≤ 50 dokumen grup.
 */
export function Sidebar() {
  const pathname = usePathname();
  const { user } = useAuth();
  const groups = useMyGroups();
  const list = groups.data ?? [];
  const groupId = groupIdFromPath(pathname);
  const current = groupId ? list.find((g) => g.id === groupId) : undefined;
  const others = list.filter((g) => g.id !== groupId);
  const slug = groupId ? activeSlug(pathname, groupId) : null;

  const name = user?.displayName || user?.email || "Tamu";
  const provider = user?.isAnonymous
    ? "Akun tamu"
    : user?.providerData.some((p) => p.providerId === "google.com")
      ? "Masuk dengan Google"
      : (user?.email ?? "");

  return (
    <nav
      aria-label="Navigasi utama"
      style={{ viewTransitionName: "app-rail" }}
      className="sticky top-0 hidden h-dvh w-62 shrink-0 flex-col gap-6 overflow-y-auto border-r bg-card px-3 py-4 lg:flex"
    >
      <Link href="/groups" className="flex h-9 w-fit items-center gap-2.5 rounded-lg px-2" aria-label="Tally — grup saya">
        <LogoMark className="size-7" title="" />
        <span className="text-lg font-extrabold tracking-[-0.03em]">Tally</span>
      </Link>

      {groupId ? (
        <div className="flex flex-col gap-3">
          <Link
            href="/groups"
            transitionTypes={["nav-back"]}
            aria-label="Ganti grup"
            className="flex items-center gap-2.5 rounded-xl border bg-card px-2.5 py-2 transition-colors hover:bg-accent"
          >
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-xs font-extrabold text-brand-ink">
              {current ? initials(current.name) : ""}
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
              {current ? (
                <>
                  <span className="truncate text-sm font-bold">{current.name}</span>
                  <span className="text-xs text-muted-foreground">
                    {current.memberCount} anggota · {current.status === "closed" ? "ditutup" : "aktif"}
                  </span>
                </>
              ) : (
                <span className="block h-4 w-28 animate-pulse rounded bg-muted" />
              )}
            </span>
            <ChevronsUpDownIcon className="size-4 shrink-0 text-muted-foreground" />
          </Link>
          <ul className="flex flex-col gap-0.5">
            {[...GROUP_TABS, GROUP_SETTINGS].map((tab) => {
              const active = slug === tab.slug;
              const Icon = tab.icon;
              const badge = tab.slug === "settle" && current && current.pendingCount > 0 ? current.pendingCount : null;
              return (
                <li key={tab.slug}>
                  <SidebarLink
                    href={tab.slug ? `/groups/${groupId}/${tab.slug}` : `/groups/${groupId}`}
                    active={active}
                    icon={<Icon className="size-[1.125rem]" strokeWidth={1.9} />}
                    trailing={
                      badge !== null && (
                        <span className="money inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-negative-soft px-1.5 text-[0.6875rem] font-extrabold text-negative-ink">
                          {badge}
                          <span className="sr-only"> belum lunas</span>
                        </span>
                      )
                    }
                  >
                    {tab.label}
                  </SidebarLink>
                </li>
              );
            })}
          </ul>
        </div>
      ) : (
        <ul className="flex flex-col gap-0.5">
          <li>
            <SidebarLink href="/groups" active={pathname === "/groups"} icon={<LayersIcon className="size-[1.125rem]" strokeWidth={1.9} />}>
              Grup saya
            </SidebarLink>
          </li>
          <li>
            <SidebarLink href="/akun" active={pathname.startsWith("/akun")} icon={<UserRoundIcon className="size-[1.125rem]" strokeWidth={1.9} />}>
              Akun
            </SidebarLink>
          </li>
        </ul>
      )}

      {others.length > 0 && (
        <div className="flex flex-col gap-0.5">
          <p className="px-2.5 pb-1.5 text-[0.6875rem] font-bold tracking-[0.06em] text-muted-foreground">
            {groupId ? "GRUP LAIN" : "GRUP"}
          </p>
          <ul className="flex flex-col gap-0.5">
            {others.slice(0, OTHER_GROUPS_SHOWN).map((g) => (
              <li key={g.id}>
                <Link
                  href={`/groups/${g.id}`}
                  className="flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-sm font-semibold text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                >
                  <span
                    aria-hidden
                    className={cn("size-2 shrink-0 rounded-full", g.status === "closed" ? "bg-muted-foreground/40" : "bg-positive")}
                  />
                  <span className="min-w-0 flex-1 truncate">{g.name}</span>
                  {g.status === "closed" && <span className="text-[0.6875rem] font-bold">Ditutup</span>}
                </Link>
              </li>
            ))}
          </ul>
          {groupId && (
            <Link
              href="/groups"
              transitionTypes={["nav-back"]}
              className="flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-sm font-semibold text-primary transition-colors hover:bg-accent"
            >
              <LayersIcon className="size-4" /> Semua grup
            </Link>
          )}
        </div>
      )}

      <Link
        href="/akun"
        aria-current={pathname.startsWith("/akun") ? "page" : undefined}
        className="mt-auto flex items-center gap-2.5 rounded-xl border-t px-2.5 pt-3 transition-colors hover:text-primary"
      >
        <MemberAvatar member={{ displayName: name, order: 0 }} size="sm" />
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-sm font-bold">{name}</span>
          {provider && <span className="truncate text-xs text-muted-foreground">{provider}</span>}
        </span>
      </Link>
    </nav>
  );
}

function SidebarLink({
  href,
  active,
  icon,
  trailing,
  children,
}: {
  href: string;
  active: boolean;
  icon: ReactNode;
  trailing?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      transitionTypes={["nav-tab"]}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex h-10 items-center gap-2.5 rounded-lg px-2.5 text-sm transition-colors hover:bg-accent hover:text-foreground",
        active ? "bg-accent font-bold text-foreground" : "font-semibold text-muted-foreground",
      )}
    >
      {icon}
      <span className="min-w-0 flex-1 truncate">{children}</span>
      {trailing}
    </Link>
  );
}
