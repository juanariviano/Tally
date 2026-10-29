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

export function SignInLink() {
  const { user, ready } = useAuth();
  if (ready && user) return null;
  return (
    <Link href="/masuk" className="inline-flex h-11 items-center rounded-full px-4 text-[0.9375rem] font-semibold hover:bg-accent">
      Masuk
    </Link>
  );
}
