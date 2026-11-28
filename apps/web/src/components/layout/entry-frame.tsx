import { ArrowLeftIcon } from "lucide-react";
import Link from "next/link";
import { Suspense, ViewTransition, type ReactNode } from "react";
import { Logo } from "@/components/brand/logo";

export function EntryFrame({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-background">
      <header className="pt-safe border-b bg-card">
        <div className="mx-auto flex min-h-17 w-full max-w-7xl items-center justify-between gap-4 px-5 sm:px-8">
          <Link href="/" transitionTypes={["nav-back"]} className="inline-flex min-h-11 items-center" aria-label="Tally — beranda">
            <ViewTransition name="public-tally-logo" default="none" share="public-brand"><Logo /></ViewTransition>
          </Link>
          <Link href="/" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary hover:underline">
            <ArrowLeftIcon size={17} aria-hidden /> Beranda
          </Link>
        </div>
      </header>
      <main className="mx-auto w-full max-w-xl px-4 py-8 sm:px-8 sm:py-16">
        <div className="w-full rounded-card border border-t-4 border-t-primary bg-card p-5 shadow-sm sm:p-9 [&_h1]:font-heading [&_h1]:text-[2.75rem] [&_h1]:leading-none [&_h1]:font-bold [&_h1]:tracking-[-0.06em]">
          <Suspense fallback={<span className="block h-80 animate-pulse rounded-card bg-muted" />}>{children}</Suspense>
        </div>

      </main>
    </div>
  );
}
