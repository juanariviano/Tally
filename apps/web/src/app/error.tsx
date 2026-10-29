"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";

/** Batas error per segmen: menampilkan pesan ramah dan tombol coba lagi. */
export default function ErrorBoundary({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="mx-auto flex min-h-[60dvh] w-full max-w-md flex-col justify-center gap-5 px-4">
      <div className="flex flex-col gap-2">
        <h1 className="text-[1.75rem] leading-tight font-bold tracking-[-0.03em]">Ada yang tidak beres</h1>
        <p className="text-[0.9375rem] text-muted-foreground">
          Halaman ini gagal dimuat. Data grupmu aman — coba muat ulang. Kalau terus terjadi, periksa koneksi internetmu.
        </p>
      </div>
      <Button onClick={reset} className="w-fit">
        Coba lagi
      </Button>
    </main>
  );
}
