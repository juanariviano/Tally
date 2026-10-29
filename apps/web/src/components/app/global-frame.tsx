"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/brand/logo";
import { MemberAvatar } from "@/components/members/member-avatar";
import { useAuth } from "@/hooks/use-auth";

/** Bingkai halaman global (Grup saya, Akun): bar atas di ponsel, sidebar + kolom tengah di desktop. */
export function GlobalFrame({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const name = user?.displayName || user?.email || "Tamu";
  return (
    <>
      <header className="pt-safe sticky top-0 z-30 border-b bg-card lg:hidden">
        <div className="flex h-14 items-center justify-between px-4">
          <Link href="/groups" aria-label="Tally — grup saya">
            <Logo />
          </Link>
          <Link href="/akun" aria-label="Akun" className="rounded-full">
            <MemberAvatar member={{ displayName: name, order: 0 }} size="sm" />
          </Link>
        </div>
      </header>
      <main className="mx-auto w-full max-w-3xl px-4 pt-6 pb-16 lg:px-8 lg:pt-12">{children}</main>
    </>
  );
}
