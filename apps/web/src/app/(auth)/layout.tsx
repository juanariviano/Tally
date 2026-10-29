import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { Logo } from "@/components/brand/logo";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="pt-safe mx-auto flex h-16 w-full max-w-md items-center px-4">
        <Link href="/" aria-label="Tally — beranda">
          <Logo />
        </Link>
      </header>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-4 pt-4 pb-12 md:pt-10">
        <Suspense fallback={<span className="block h-96 w-full animate-pulse rounded-card bg-muted" />}>{children}</Suspense>
      </main>
    </div>
  );
}
