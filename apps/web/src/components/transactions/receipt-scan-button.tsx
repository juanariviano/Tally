"use client";

import { CameraIcon } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import type { ScanReceiptResult } from "@tally/core";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { call, toCallError } from "@/lib/firebase/callable";
import { ImageError, scanImagePayload } from "@/lib/images";

/**
 * Foto struk → dikecilkan di perangkat → endpoint scanReceipt (AI di server) → hasil
 * terstruktur. Foto tidak disimpan di mana pun (ADR 0009), dan hasilnya TIDAK disimpan
 * otomatis: pengguna memeriksa & mengoreksi di form.
 */
export function ReceiptScanButton({
  groupId,
  onScanned,
}: {
  groupId: string;
  onScanned: (result: ScanReceiptResult) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [phase, setPhase] = useState<"idle" | "preparing" | "reading">("idle");

  async function handle(file: File | undefined) {
    if (!file) return;
    try {
      setPhase("preparing");
      const image = await scanImagePayload(file);
      setPhase("reading");
      const result = await call("scanReceipt", { groupId, image });
      onScanned(result);
      toast.success(
        result.needsReview ? "Struk terbaca — periksa dulu angkanya." : "Struk terbaca. Pilih siapa memesan apa.",
      );
    } catch (error) {
      toast.error(error instanceof ImageError ? error.message : toCallError(error).message);
    } finally {
      setPhase("idle");
      if (input.current) input.current.value = "";
    }
  }

  return (
    <>
      <input
        ref={input}
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        aria-label="Foto struk"
        onChange={(e) => handle(e.target.files?.[0])}
      />
      <Button type="button" variant="secondary" size="sm" onClick={() => input.current?.click()} disabled={phase !== "idle"}>
        {phase === "idle" ? <CameraIcon /> : <Spinner />}
        {phase === "preparing" ? "Menyiapkan foto…" : phase === "reading" ? "Membaca struk…" : "Scan struk"}
      </Button>
    </>
  );
}
