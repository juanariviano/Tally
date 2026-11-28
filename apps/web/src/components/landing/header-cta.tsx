"use client";

import { ArrowRightIcon, ArrowUpRightIcon } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";

/** Tombol utama yang menyesuaikan status login (dirender di klien). */
export function HeaderCta({ size = "default" }: { size?: "default" | "lg" }) {
  const { user, ready } = useAuth();
  const signedIn = ready && user;
  return (
    <Button asChild size={size}>
      <Link href={signedIn ? "/groups" : "/daftar"} transitionTypes={["nav-forward"]}>
        {signedIn ? "Buka grup saya" : "Mulai gratis"}
        <ArrowRightIcon />
      </Link>
    </Button>
  );
}

/** Tombol garis di kanan atas: "Masuk", atau langsung ke grup bila sudah login. */
export function SignInLink({ onNavigate }: { onNavigate: () => void }) {
  const { user, ready } = useAuth();
  const signedIn = ready && user;
  return (
    <Link
      href={signedIn ? "/groups" : "/masuk"}
      onNavigate={onNavigate}
      transitionTypes={["nav-forward"]}
      className="inline-flex min-h-11 items-center gap-2 rounded-full border border-foreground/30 px-5 text-sm font-semibold transition-colors hover:border-foreground hover:bg-card"
    >
      {signedIn ? "Buka grup saya" : "Masuk"} <ArrowUpRightIcon size={16} aria-hidden />
    </Link>
  );
}
