"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/brand/logo";
import { MemberAvatar } from "@/components/members/member-avatar";
import { useAuth } from "@/hooks/use-auth";
import { NotificationButton } from "./notification-button";

/** Bilah atas ponsel dan area konten untuk halaman di luar grup. */
export function GlobalFrame({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const name = user?.displayName || user?.email || "Tamu";
  return (
    <>
      <header className="pt-safe sticky top-0 z-30 border-b bg-card lg:hidden">
        <div className="flex min-h-18 items-center justify-between gap-4 py-2 pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))]">
          <Link
            href="/groups"
            aria-label="Tally — grup saya"
            className="inline-flex min-h-12 items-center rounded-lg"
          >
            <Logo size="mobile-lg" />
          </Link>
          <div className="flex items-center gap-2">
            <NotificationButton variant="ghost" />
            <Link href="/akun" aria-label="Akun" className="inline-flex size-12 shrink-0 items-center justify-center rounded-full">
              <MemberAvatar member={{ displayName: name, order: 0 }} size="lg" />
            </Link>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl px-4 pt-6 pb-16 lg:px-8 lg:pt-12">{children}</main>
    </>
  );
}
