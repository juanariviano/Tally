"use client";

import { cn } from "cn";
import { LayersIcon, UserRoundIcon } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Suspense, use, useEffect, type ReactNode } from "react";
import { browser } from "react-dom";
import { LogoMark } from "@/components/brand/logo";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useAuth } from "@/hooks/use-auth";

/**
 * Kerangka area aplikasi (butuh login). Pemeriksaan login di sini hanya untuk UX;
 * keamanan sebenarnya ada di security rules dan Cloud Functions.
 */
export function AppShell({ children }: { children: ReactNode }) {
  // Layout SELALU merender {children}. Bagian yang butuh sesi login dibungkus Suspense:
  // saat prerender di server, AuthGate menangguhkan diri (use(browser())) sehingga
  // kerangka yang tampil, bukan subtree yang "dijatuhkan".
  return (
    <div className="flex min-h-dvh">
      <AppRail />
      <div className="flex min-w-0 flex-1 flex-col">
        <Suspense fallback={<ContentSkeleton />}>
          <AuthGate>{children}</AuthGate>
        </Suspense>
      </div>
    </div>
  );
}

/** Menunggu Firebase Auth memulihkan sesi di peramban; arahkan ke /masuk bila belum login. */
function AuthGate({ children }: { children: ReactNode }) {
  use(browser("Area aplikasi membaca sesi Firebase Auth yang hanya ada di peramban."));
  const { user, ready } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (ready && !user) router.replace(`/masuk?next=${encodeURIComponent(pathname)}`);
  }, [ready, user, pathname, router]);

  if (!ready || !user) return <ContentSkeleton />;
  return children;
}

const RAIL_ITEMS = [
  { href: "/groups", label: "Grup", icon: LayersIcon, match: (p: string) => p.startsWith("/groups") },
  { href: "/akun", label: "Akun", icon: UserRoundIcon, match: (p: string) => p.startsWith("/akun") },
];

/** Rail ikon desktop (taste-skill: icon rail untuk produk dengan sedikit tujuan). */
function AppRail() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Navigasi utama"
      style={{ viewTransitionName: "app-rail" }}
      className="sticky top-0 hidden h-dvh w-16 shrink-0 flex-col items-center gap-2 border-r bg-card py-4 md:flex"
    >
      <Link href="/groups" className="mb-4 rounded-xl" aria-label="Tally — grup saya">
        <LogoMark className="size-9" title="" />
      </Link>
      {RAIL_ITEMS.map(({ href, label, icon: Icon, match }) => {
        const active = match(pathname);
        return (
          <Tooltip key={href}>
            <TooltipTrigger asChild>
              <Link
                href={href}
                aria-label={label}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex size-11 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-accent hover:text-foreground",
                  active && "bg-accent text-foreground",
                )}
              >
                <Icon className="size-[1.15rem]" strokeWidth={1.75} />
              </Link>
            </TooltipTrigger>
            <TooltipContent side="right">{label}</TooltipContent>
          </Tooltip>
        );
      })}
    </nav>
  );
}

export function AppShellSkeleton() {
  return (
    <div className="flex min-h-dvh">
      <div className="hidden w-16 shrink-0 border-r bg-card md:block" />
      <ContentSkeleton />
    </div>
  );
}

/** Kerangka isi: bentuk akhir dengan blok abu-abu seukuran konten aslinya (tanpa shimmer). */
export function ContentSkeleton() {
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 pt-6 md:px-8 md:pt-10" aria-busy="true" aria-label="Memuat">
      <span className="block h-8 w-48 animate-pulse rounded-lg bg-muted" />
      <span className="block h-36 w-full animate-pulse rounded-card bg-muted" />
      <span className="block h-56 w-full animate-pulse rounded-card bg-muted" />
    </div>
  );
}
