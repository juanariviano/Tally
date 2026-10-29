"use client";

import { ArrowRightIcon } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";

/** Tombol utama yang menyesuaikan status login (dirender di klien). */
export function HeaderCta({ size = "default" }: { size?: "default" | "lg" }) {
  const { user, ready } = useAuth();
  const signedIn = ready && user;
  return (
    <Button asChild size={size}>
      <Link href={signedIn ? "/groups" : "/daftar"}>
        {signedIn ? "Buka grup saya" : "Mulai gratis"}
        <ArrowRightIcon />
      </Link>
    </Button>
  );
}

/** Tombol garis di kanan atas: "Masuk", atau langsung ke grup bila sudah login. */
export function SignInLink() {
  const { user, ready } = useAuth();
  const signedIn = ready && user;
  return (
    <Link
      href={signedIn ? "/groups" : "/masuk"}
      className="inline-flex h-10 items-center rounded-full border border-primary px-4.5 text-[0.9375rem] font-semibold text-primary transition-colors hover:bg-brand-soft"
    >
      {signedIn ? "Buka grup saya" : "Masuk"}
    </Link>
  );
}
