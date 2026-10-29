"use client";

import { cn } from "cn";
import { ChevronLeftIcon, EllipsisIcon, PlusIcon, SettingsIcon, UserPlusIcon, UsersRoundIcon } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { EmptyState, OfflineNotice } from "@/components/feedback/states";
import { SavingIndicator } from "@/components/feedback/saving-indicator";
import { isParty } from "@/components/settle/transfer-row";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useGroup } from "@/hooks/use-group";
import { useOnline } from "@/hooks/use-online";
import { SPRING_SNAPPY } from "@/lib/motion";
import { activeSlug, GROUP_SETTINGS, GROUP_TABS, type GroupSection } from "./group-nav";

export function GroupShell({ children }: { children: ReactNode }) {
  const { groupId, group, members, me, isAdmin, pending, denied, loading } = useGroup();
  const pathname = usePathname();
  const online = useOnline();
  const base = `/groups/${groupId}`;
  const current = activeSlug(pathname, groupId);
  const isFormPage = /\/transaksi\/(baru|[^/]+\/ubah)$/.test(pathname);
  const open = group?.status === "open";
  // Badge Settle up di ponsel: transfer yang melibatkanku dan belum lunas.
  const myPending = me ? pending.filter((s) => isParty(s, me.id)).length : 0;

  const section = [...GROUP_TABS, GROUP_SETTINGS].find((t) => t.slug === current && t.slug !== "");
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
      <header style={{ viewTransitionName: "group-header" }} className="pt-safe sticky top-0 z-30 border-b bg-card">
        {/* Ponsel & tablet: kembali, nama grup, status simpan, menu. */}
        <div className="flex h-15 items-center gap-1 px-1.5 lg:hidden">
          <Button asChild variant="ghost" size="icon">
            <Link href="/groups" transitionTypes={["nav-back"]} aria-label="Kembali ke grup saya">
              <ChevronLeftIcon className="size-5" />
            </Link>
          </Button>
          <div className="flex min-w-0 flex-1 flex-col">
            {group ? (
              <>
                <p className="flex min-w-0 items-center gap-2 text-base font-bold tracking-tight">
                  <span className="truncate">{group.name}</span>
                  {group.status === "closed" && <Badge variant="neutral">Ditutup</Badge>}
                </p>
                <p className="text-xs text-muted-foreground">{members.length} anggota</p>
              </>
            ) : (
              <span className="block h-5 w-40 animate-pulse rounded-md bg-muted" />
            )}
          </div>
          <SavingIndicator groupId={groupId} />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="Menu grup">
                <EllipsisIcon className="size-5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-52">
              <DropdownMenuItem asChild>
                <Link href={`${base}/anggota`} transitionTypes={["nav-tab"]}>
                  <UsersRoundIcon /> Anggota & undangan
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href={`${base}/pengaturan`} transitionTypes={["nav-forward"]}>
                  <SettingsIcon /> Pengaturan grup
                </Link>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Desktop: jejak + aksi utama. Menu bagian grup ada di sidebar. */}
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
      </header>

      <main
        className={cn(
          "mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 pt-5 lg:px-7 lg:pt-7",
          isFormPage ? "pb-10" : "pb-[calc(6rem+env(safe-area-inset-bottom))] lg:pb-12",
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

      {!isFormPage && <MobileTabBar base={base} current={current} canAdd={open} settleBadge={myPending} />}
    </div>
  );
}

/** Bar bawah ponsel: 4 tujuan + tombol "Catat" di tengah (aksi paling sering, satu ketukan). */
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
  const left = GROUP_TABS.slice(0, 2);
  const right = GROUP_TABS.slice(2);
  const item = (tab: GroupSection) => {
    const active = current === tab.slug;
    const Icon = tab.icon;
    const badge = tab.slug === "settle" && settleBadge > 0 ? settleBadge : null;
    return (
      <Link
        key={tab.slug}
        href={tab.slug ? `${base}/${tab.slug}` : base}
        transitionTypes={["nav-tab"]}
        aria-current={active ? "page" : undefined}
        className={cn(
          "flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-1 text-[0.6875rem] font-semibold text-muted-foreground",
          active && "font-bold text-brand-ink",
        )}
      >
        <span className="relative flex h-7 w-12 items-center justify-center">
          {active && (
            <motion.span
              layoutId="group-tabbar-pill"
              transition={SPRING_SNAPPY}
              className="absolute inset-0 rounded-full bg-brand-soft"
            />
          )}
          <Icon className="relative size-5" strokeWidth={active ? 2.2 : 1.8} />
          {badge !== null && (
            <span className="money absolute -top-1 right-0.5 inline-flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-negative px-1 text-[0.6875rem] font-extrabold text-card">
              {badge}
              <span className="sr-only"> transfer belum lunas</span>
            </span>
          )}
        </span>
        <span className="relative">{tab.label}</span>
      </Link>
    );
  };

  return (
    <nav
      aria-label="Bagian grup"
      style={{ viewTransitionName: "app-tabbar" }}
      className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t bg-card lg:hidden"
    >
      <div className="mx-auto flex h-[4.5rem] max-w-lg items-center px-1.5">
        {left.map(item)}
        {canAdd && (
          <motion.div whileTap={{ scale: 0.95 }} transition={SPRING_SNAPPY} className="mx-1 shrink-0">
            <Link
              href={`${base}/transaksi/baru`}
              transitionTypes={["nav-forward"]}
              aria-label="Catat pengeluaran"
              className="flex h-12 items-center gap-1.5 rounded-full bg-primary px-4.5 text-[0.9375rem] font-bold text-primary-foreground shadow-[0_1px_2px_rgb(23_6_100/0.12),0_8px_18px_-8px_rgb(91_91_214/0.7)]"
            >
              <PlusIcon className="size-5" strokeWidth={2.6} />
              Catat
            </Link>
          </motion.div>
        )}
        {right.map(item)}
      </div>
    </nav>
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
