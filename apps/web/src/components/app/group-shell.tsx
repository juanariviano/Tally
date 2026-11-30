"use client";

import { cn } from "cn";
import { BellIcon, ChevronLeftIcon, MenuIcon, PlusIcon, UserPlusIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { EmptyState, OfflineNotice } from "@/components/feedback/states";
import { SavingIndicator } from "@/components/feedback/saving-indicator";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useGroup } from "@/hooks/use-group";
import { UNREAD_NOTIFICATION_STATUS_ID, useNotifications } from "@/hooks/use-notifications";
import { useOnline } from "@/hooks/use-online";
import { activeSlug, GROUP_ACTIVITY, GROUP_DETAILS, GROUP_MEMBERS, GROUP_TABS, type GroupSection } from "./group-nav";
import { UnreadNotificationBadge } from "./notification-button";

export function GroupShell({ children }: { children: ReactNode }) {
  const { groupId, group, members, isAdmin, pending, denied, loading } = useGroup();
  const pathname = usePathname();
  const { unreadCount } = useNotifications();
  const unreadDescription = unreadCount > 0 ? UNREAD_NOTIFICATION_STATUS_ID : undefined;
  const online = useOnline();
  const base = `/groups/${groupId}`;
  const current = activeSlug(pathname, groupId);
  const isFormPage = /\/transaksi\/(baru|[^/]+\/ubah)$/.test(pathname);
  const open = group?.status === "open";

  const section = GROUP_TABS.find((t) => t.slug === current && t.slug !== "");
  const pageLabel = /\/transaksi\/baru$/.test(pathname)
    ? "Catat pengeluaran"
    : /\/ubah$/.test(pathname)
      ? "Ubah transaksi"
      : (section?.label ?? null);

  if (denied) {
    return (
      <main className="mx-auto w-full max-w-xl px-4 pt-10">
        <EmptyState
          title="Grup tidak ditemukan"
          action={
            <Button asChild variant="secondary">
              <Link href="/groups">Kembali ke grup saya</Link>
            </Button>
          }
        >
          Grup ini tidak ada, atau kamu belum menjadi anggotanya. Minta tautan undangan dari admin grup.
        </EmptyState>
      </main>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <header style={{ viewTransitionName: "group-header" }} className="pt-safe border-b bg-card">
        <div className="flex flex-col gap-2.5 py-3 pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] lg:hidden">
          <div className="flex min-h-13 items-center gap-3">
            <Button asChild variant="outline" size="icon-lg" className="size-13 rounded-xl text-xl">
              <Link href="/groups" transitionTypes={["nav-back"]} aria-label="Kembali ke grup saya">
                <ChevronLeftIcon aria-hidden />
              </Link>
            </Button>
            <div className="min-w-0 flex-1">
              {group ? (
                <>
                  <p className="text-[1.375rem] leading-tight font-bold tracking-tight wrap-anywhere">{group.name}</p>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-base leading-tight text-muted-foreground">
                    <span>{members.length} anggota</span>
                    {group.status === "closed" && <Badge variant="neutral" className="h-5">Ditutup</Badge>}
                  </div>
                </>
              ) : (
                <span className="block h-5 w-40 max-w-full animate-pulse rounded-md bg-muted" />
              )}
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="outline"
                  size="icon-lg"
                  className="relative size-13 rounded-xl text-xl"
                  aria-label="Menu grup"
                  aria-describedby={unreadDescription}
                >
                  <MenuIcon aria-hidden />
                  <UnreadNotificationBadge count={unreadCount} className="absolute end-0.5 top-0.5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                sideOffset={8}
                collisionPadding={12}
                className="w-64 max-w-(--radix-dropdown-menu-content-available-width) rounded-2xl p-2"
              >
                <DropdownMenuGroup className="grid gap-1">
                  {GROUP_DETAILS.map(({ slug, label, icon: Icon }) => (
                    <DropdownMenuItem
                      key={slug}
                      asChild
                      className="min-h-12 gap-3 rounded-xl px-3 py-2 text-base leading-snug aria-[current=page]:bg-brand-soft aria-[current=page]:font-semibold"
                    >
                      <Link href={`${base}/${slug}`} transitionTypes={["nav-tab"]} aria-current={current === slug ? "page" : undefined}>
                        <Icon aria-hidden />
                        <span className="min-w-0 wrap-break-word">{slug === "anggota" ? "Anggota & undangan" : label}</span>
                      </Link>
                    </DropdownMenuItem>
                  ))}
                  <DropdownMenuItem asChild className="min-h-12 gap-3 rounded-xl px-3 py-2 text-base">
                    <Link href="/notifikasi" aria-describedby={unreadDescription}>
                      <BellIcon aria-hidden />
                      <span>Notifikasi</span>
                      <UnreadNotificationBadge count={unreadCount} className="ms-auto" />
                    </Link>
                  </DropdownMenuItem>
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
          <SavingIndicator groupId={groupId} className="empty:hidden [&_button]:min-h-12" />
        </div>

        {/* Desktop: jejak + aksi utama. Menu bagian grup tampil di bawahnya. */}
        <div className="mx-auto hidden h-15 w-full max-w-6xl items-center gap-3 px-7 lg:flex">
          <nav aria-label="Jejak" className="flex min-w-0 flex-1 items-center gap-2 text-sm">
            <Link href="/groups" transitionTypes={["nav-back"]} className="shrink-0 text-muted-foreground hover:text-foreground">
              Grup
            </Link>
            <span aria-hidden className="text-muted-foreground/60">
              /
            </span>
            {pageLabel ? (
              <>
                <Link href={base} transitionTypes={["nav-back"]} className="truncate text-muted-foreground hover:text-foreground">
                  {group?.name}
                </Link>
                <span aria-hidden className="text-muted-foreground/60">
                  /
                </span>
                <span className="truncate font-bold" aria-current="page">
                  {pageLabel}
                </span>
              </>
            ) : (
              <span className="truncate font-bold" aria-current="page">
                {group?.name}
              </span>
            )}
            {group?.status === "closed" && <Badge variant="neutral">Ditutup</Badge>}
          </nav>
          <SavingIndicator groupId={groupId} />
          {!isFormPage && open && isAdmin && (
            <Button asChild variant="outline" size="sm">
              <Link href={`${base}/anggota`} transitionTypes={["nav-tab"]}>
                <UserPlusIcon /> Undang
              </Link>
            </Button>
          )}
          {!isFormPage && open && (
            <Button asChild size="sm">
              <Link href={`${base}/transaksi/baru`} transitionTypes={["nav-forward"]}>
                <PlusIcon /> Catat pengeluaran
              </Link>
            </Button>
          )}
        </div>
        <nav aria-label="Bagian grup" className="mx-auto hidden w-full max-w-6xl items-center gap-6 px-7 lg:flex">
          {GROUP_TABS.map(({ slug, label, icon: Icon }) => (
            <Link
              key={slug}
              href={slug ? `${base}/${slug}` : base}
              transitionTypes={["nav-tab"]}
              aria-current={current === slug ? "page" : undefined}
              className="inline-flex min-h-12 shrink-0 items-center gap-2 border-b-2 border-transparent px-1 text-sm font-semibold text-muted-foreground hover:text-foreground aria-[current=page]:border-primary aria-[current=page]:font-extrabold aria-[current=page]:text-primary"
            >
              <Icon className="size-4" aria-hidden /> {label}
              {slug === "settle" && pending.length > 0 && <Badge variant="warning">{pending.length}<span className="sr-only"> transfer belum lunas</span></Badge>}
            </Link>
          ))}
        </nav>
      </header>

      <main
        className={cn(
          "mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 pt-5 lg:px-7 lg:pt-7",
          isFormPage ? "pb-10" : "pb-4 lg:pb-12",
        )}
      >
        {!online && <OfflineNotice />}
        {group?.status === "closed" && (
          <p className="rounded-xl bg-muted px-4 py-3 text-sm text-muted-foreground">
            Grup ini sudah ditutup. Semua transfer sudah lunas; data tetap bisa dilihat.
          </p>
        )}
        {loading ? <GroupContentSkeleton /> : children}
      </main>

      {!isFormPage && <MobileTabBar base={base} current={current} canAdd={open} settleBadge={pending.length} />}
    </div>
  );
}

/** Empat tujuan grup dan pintasan untuk mencatat pengeluaran. */
function MobileTabBar({
  base,
  current,
  canAdd,
  settleBadge,
}: {
  base: string;
  current: string;
  canAdd: boolean;
  settleBadge: number;
}) {
  const [overview, transactions, settle] = GROUP_ACTIVITY;
  const item = (tab: GroupSection) => {
    const active = current === tab.slug;
    const Icon = tab.icon;
    const badge = tab.slug === "settle" && settleBadge > 0 ? settleBadge : null;
    return (
      <Link
        key={tab.slug}
        href={tab.slug ? `${base}/${tab.slug}` : base}
        aria-current={active ? "page" : undefined}
        className={cn(
          "flex min-h-13 min-w-11 flex-auto flex-col items-center justify-center gap-0.5 rounded-xl px-0.5 py-1.5 text-center text-xs leading-tight font-semibold text-muted-foreground active:bg-accent sm:text-sm",
          active && "bg-brand-soft font-bold text-brand-ink",
        )}
      >
        <span className="relative flex h-5 w-9 items-center justify-center">
          <Icon className="size-[1.125rem]" strokeWidth={active ? 2.2 : 1.8} aria-hidden />
          {badge !== null && (
            <span className="money absolute -top-1 right-0.5 inline-flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-negative px-1 text-[0.6875rem] font-extrabold text-card">
              {badge}
              <span className="sr-only"> transfer belum lunas</span>
            </span>
          )}
        </span>
        <span className="wrap-anywhere">{tab.label}</span>
      </Link>
    );
  };

  return (
    <div
      style={{ viewTransitionName: "app-tabbar" }}
      className="group-mobile-dock sticky bottom-0 z-40 bg-background before:pointer-events-none before:absolute before:inset-x-0 before:-top-2 before:h-2 before:bg-linear-to-b before:from-transparent before:to-background max-[22.5rem]:[--group-dock-edge:0.5rem] lg:hidden"
    >
      <nav
        aria-label="Bagian grup"
        className="mx-auto flex max-w-md flex-wrap gap-x-0.5 gap-y-1 rounded-2xl border bg-card p-1 shadow-sm shadow-black/10 min-[22.5rem]:gap-x-1 dark:shadow-black/25"
      >
        {item(overview)}
        {item(transactions)}
        {canAdd && (
          <Button asChild className="h-auto min-h-13 min-w-11 flex-auto flex-col gap-0.5 rounded-xl px-1 py-1.5 text-xs leading-tight font-bold sm:text-sm">
            <Link href={`${base}/transaksi/baru`} aria-label="Catat pengeluaran">
              <PlusIcon aria-hidden data-icon="inline-start" strokeWidth={2.5} />
              Catat
            </Link>
          </Button>
        )}
        {item(settle)}
        {item(GROUP_MEMBERS)}
      </nav>
    </div>
  );
}

function GroupContentSkeleton() {
  return (
    <div className="flex flex-col gap-6">
      <span className="block h-8 w-56 animate-pulse rounded-lg bg-muted" />
      <span className="block h-40 w-full animate-pulse rounded-card bg-muted" />
      <span className="block h-64 w-full animate-pulse rounded-card bg-muted" />
    </div>
  );
}
