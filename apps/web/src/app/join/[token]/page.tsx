import { Suspense } from "react";
import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { JoinInvite } from "./join-invite";

export const metadata = {
  title: "Undangan grup",
  robots: { index: false, follow: false },
};

/** Token undangan hanya ada di URL; halaman ini tidak pernah diindeks mesin pencari. */
export default function JoinPage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="pt-safe mx-auto flex h-16 w-full max-w-md items-center px-4">
        <Link href="/" aria-label="Tally — beranda">
          <Logo />
        </Link>
      </header>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-4 pt-4 pb-12 md:pt-10">
        <Suspense fallback={<span className="block h-80 w-full animate-pulse rounded-card bg-muted" />}>
          <JoinInvite />
        </Suspense>
      </main>
    </div>
  );
}
