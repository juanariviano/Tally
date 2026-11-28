"use client";

import { CameraIcon, UploadIcon } from "lucide-react";
import { useRef, useState, type ChangeEvent } from "react";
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
  const cameraInput = useRef<HTMLInputElement>(null);
  const uploadInput = useRef<HTMLInputElement>(null);
  const [phase, setPhase] = useState<"idle" | "preparing" | "reading">("idle");

  async function handleSelection(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file || phase !== "idle") return;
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
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-medium" id="receipt-scan-label">Scan struk</p>
      <input
        ref={cameraInput}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={handleSelection}
      />
      <input ref={uploadInput} type="file" accept="image/*" hidden onChange={handleSelection} />
      <div role="group" aria-labelledby="receipt-scan-label" className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="hidden min-h-11 flex-1 px-2 [@media(any-pointer:coarse)]:inline-flex"
          onClick={() => cameraInput.current?.click()}
          disabled={phase !== "idle"}
        >
          <CameraIcon data-icon="inline-start" aria-hidden /> Ambil foto
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="min-h-11 [@media(any-pointer:coarse)]:flex-1 [@media(any-pointer:coarse)]:px-2"
          onClick={() => uploadInput.current?.click()}
          disabled={phase !== "idle"}
        >
          <UploadIcon data-icon="inline-start" aria-hidden /> Unggah foto
        </Button>
      </div>
      <div role="status" className="empty:sr-only">
        {phase !== "idle" && (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Spinner aria-hidden /> {phase === "preparing" ? "Menyiapkan foto…" : "Membaca struk…"}
          </p>
        )}
      </div>
    </div>
  );
}
