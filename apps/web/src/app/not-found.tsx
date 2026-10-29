import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-6 px-4">
      <Logo />
      <div className="flex flex-col gap-2">
        <h1 className="text-[1.75rem] leading-tight font-bold tracking-[-0.03em]">Halaman tidak ditemukan</h1>
        <p className="text-[0.9375rem] text-muted-foreground">
          Tautan ini mungkin salah ketik atau sudah tidak berlaku. Kalau ini tautan undangan, minta tautan baru dari admin grup.
        </p>
      </div>
      <Button asChild className="w-fit">
        <Link href="/groups">Ke grup saya</Link>
      </Button>
    </main>
  );
}
