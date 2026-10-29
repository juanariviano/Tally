"use client";

import { cn } from "cn";
import {
  ArrowLeftRightIcon,
  ChevronLeftIcon,
  EllipsisIcon,
  HouseIcon,
  PlusIcon,
  ReceiptTextIcon,
  SettingsIcon,
  UsersRoundIcon,
} from "lucide-react";
import { motion } from "motion/react";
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
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useGroup } from "@/hooks/use-group";
import { useOnline } from "@/hooks/use-online";
import { SPRING_SNAPPY } from "@/lib/motion";

interface Tab {
  slug: string;
  label: string;
  icon: typeof HouseIcon;
}

const TABS: Tab[] = [
  { slug: "", label: "Ringkasan", icon: HouseIcon },
  { slug: "transaksi", label: "Transaksi", icon: ReceiptTextIcon },
  { slug: "settle", label: "Settle up", icon: ArrowLeftRightIcon },
  { slug: "anggota", label: "Anggota", icon: UsersRoundIcon },
];

function activeSlug(pathname: string, groupId: string): string {
  const rest = pathname.slice(`/groups/${groupId}`.length).replace(/^\//, "");
  return rest.split("/")[0] ?? "";
}

export function GroupShell({ children }: { children: ReactNode }) {
  const { groupId, group, denied, loading } = useGroup();
  const pathname = usePathname();
  const online = useOnline();
  const base = `/groups/${groupId}`;
  const current = activeSlug(pathname, groupId);
  const isFormPage = /\/transaksi\/(baru|[^/]+\/ubah)$/.test(pathname);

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
      <header
        style={{ viewTransitionName: "group-header" }}
        className="pt-safe sticky top-0 z-30 border-b bg-background/95"
      >
        <div className="mx-auto flex h-14 w-full max-w-5xl items-center gap-2 px-2 md:h-16 md:px-8">
          <Button asChild variant="ghost" size="icon" className="md:hidden">
            <Link href="/groups" transitionTypes={["nav-back"]} aria-label="Kembali ke grup saya">
              <ChevronLeftIcon className="size-5" />
            </Link>
          </Button>
          <div className="flex min-w-0 flex-1 items-center gap-2">
            {group ? (
              <p className="truncate text-base font-bold tracking-tight md:text-lg">{group.name}</p>
            ) : (
              <span className="block h-5 w-40 animate-pulse rounded-md bg-muted" />
            )}
            {group?.status === "closed" && <Badge variant="neutral">Ditutup</Badge>}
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

        {/* Tab desktop — indikator aktif meluncur antar tab (Motion layoutId). */}
        <nav aria-label="Bagian grup" className="mx-auto hidden w-full max-w-5xl gap-1 px-6 md:flex">
          {[...TABS, { slug: "pengaturan", label: "Pengaturan", icon: SettingsIcon }].map((tab) => {
            const active = current === tab.slug;
            return (
              <Link
                key={tab.slug}
                href={tab.slug ? `${base}/${tab.slug}` : base}
                transitionTypes={["nav-tab"]}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex h-11 items-center px-3 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground",
                  active && "text-foreground",
                )}
              >
                {tab.label}
                {active && (
                  <motion.span
                    layoutId="group-tab-indicator"
                    transition={SPRING_SNAPPY}
                    className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-foreground"
                  />
                )}
              </Link>
            );
          })}
        </nav>
      </header>

      <main
        className={cn(
          "mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 pt-5 md:px-8 md:pt-8",
          isFormPage ? "pb-10" : "pb-[calc(6rem+env(safe-area-inset-bottom))] md:pb-16",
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

      {!isFormPage && <MobileTabBar base={base} current={current} canAdd={group?.status === "open"} />}
    </div>
  );
}

/** Bar bawah ponsel: 4 tujuan + tombol Tambah di tengah (aksi paling sering, satu ketukan). */
function MobileTabBar({ base, current, canAdd }: { base: string; current: string; canAdd: boolean }) {
  const left = TABS.slice(0, 2);
  const right = TABS.slice(2);
  const item = (tab: Tab) => {
    const active = current === tab.slug;
    const Icon = tab.icon;
    return (
      <Link
        key={tab.slug}
        href={tab.slug ? `${base}/${tab.slug}` : base}
        transitionTypes={["nav-tab"]}
        aria-current={active ? "page" : undefined}
        className={cn(
          "relative flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[0.6875rem] font-semibold text-muted-foreground",
          active && "text-foreground",
        )}
      >
        {active && (
          <motion.span
            layoutId="group-tabbar-pill"
            transition={SPRING_SNAPPY}
            className="absolute inset-x-3 top-1.5 h-8 rounded-full bg-accent"
          />
        )}
        <Icon className="relative size-5" strokeWidth={active ? 2.25 : 1.75} />
        <span className="relative">{tab.label}</span>
      </Link>
    );
  };

  return (
    <nav
      aria-label="Bagian grup"
      style={{ viewTransitionName: "app-tabbar" }}
      className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t bg-card md:hidden"
    >
      <div className="mx-auto flex max-w-lg items-stretch px-1">
        {left.map(item)}
        <div className="flex flex-1 items-center justify-center">
          {canAdd ? (
            <motion.div whileTap={{ scale: 0.92 }} transition={SPRING_SNAPPY}>
              <Link
                href={`${base}/transaksi/baru`}
                transitionTypes={["nav-forward"]}
                aria-label="Tambah pengeluaran"
                className="flex size-12 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/25"
              >
                <PlusIcon className="size-6" strokeWidth={2.5} />
              </Link>
            </motion.div>
          ) : (
            <span className="size-12" />
          )}
        </div>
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
