"use client";

import { usePathname, useRouter } from "next/navigation";
import { Suspense, use, useEffect, type ReactNode } from "react";
import { browser } from "react-dom";
import { useAuth } from "@/hooks/use-auth";
import { WorkspaceNav } from "./workspace-nav";

/**
 * Kerangka area aplikasi (butuh login). Pemeriksaan login di sini hanya untuk UX;
 * keamanan sebenarnya ada di security rules dan Cloud Functions.
 */
export function AppShell({ children }: { children: ReactNode }) {
  // Layout SELALU merender {children}. Bagian yang butuh sesi login dibungkus Suspense:
  // saat prerender di server, AuthGate menangguhkan diri (use(browser())) sehingga
  // kerangka yang tampil, bukan subtree yang "dijatuhkan".
  return (
    <div className="flex min-h-dvh flex-col">
      <Suspense fallback={<ToolbarPlaceholder />}>
        <BrowserWorkspaceNav />
      </Suspense>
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

/** Navigasi membaca sesi & listener Firestore, jadi hanya dirender di peramban (seperti AuthGate). */
function BrowserWorkspaceNav() {
  use(browser("Navigasi membaca sesi Firebase Auth dan daftar grup yang hanya ada di peramban."));
  return <WorkspaceNav />;
}

export function AppShellSkeleton() {
  return (
    <div className="flex min-h-dvh flex-col">
      <ToolbarPlaceholder />
      <ContentSkeleton />
    </div>
  );
}

function ToolbarPlaceholder() {
  return <div className="hidden h-17 shrink-0 border-b bg-toolbar lg:block" />;
}

/** Kerangka isi: bentuk akhir dengan blok abu-abu seukuran konten aslinya (tanpa shimmer). */
export function ContentSkeleton() {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 pt-6 lg:px-7 lg:pt-8" aria-busy="true" aria-label="Memuat">
      <span className="block h-8 w-48 animate-pulse rounded-lg bg-muted" />
      <span className="block h-36 w-full animate-pulse rounded-card bg-muted" />
      <span className="block h-56 w-full animate-pulse rounded-card bg-muted" />
    </div>
  );
}
