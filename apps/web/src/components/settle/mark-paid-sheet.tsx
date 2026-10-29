"use client";

import { CameraIcon, XIcon } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { formatRupiah, LIMITS } from "@tally/core";
import { ResponsiveSheet } from "@/components/layout/responsive-sheet";
import { CheckDraw } from "@/components/motion/check-draw";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import type { Member, Settlement } from "@/hooks/use-group";
import { call, toCallError } from "@/lib/firebase/callable";
import { ImageError, proofImagePayload } from "@/lib/images";
import { PaymentMethodsList } from "./payment-methods";

/**
 * Aturan produk 2 (keputusan Juan 2026-10-29):
 *  - mode "claim" (yang berutang, tombol "Lunasi"): menandai SUDAH TRANSFER → menunggu konfirmasi penerima.
 *  - mode "receive" (penerima, atau admin bila penerima belum punya akun): langsung LUNAS (mis. tunai).
 * Bukti bayar opsional — tidak pernah wajib. Server menentukan hasil akhirnya dari peran pemanggil.
 */
export function MarkPaidSheet({
  groupId,
  settlement,
  mode,
  from,
  to,
  meId,
  open,
  onOpenChange,
}: {
  groupId: string;
  settlement: Settlement;
  mode: "claim" | "receive";
  from: Member | undefined;
  to: Member | undefined;
  meId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [note, setNote] = useState("");
  const [proof, setProof] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<"claimed" | "paid" | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const iAmPayer = settlement.fromMember === meId;
  const toName = settlement.toMember === meId ? "kamu" : (to?.displayName ?? "penerima");

  function pickProof(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) return toast.error("Bukti bayar harus berupa foto/gambar.");
    if (preview) URL.revokeObjectURL(preview);
    setProof(file);
    setPreview(URL.createObjectURL(file));
  }

  async function submit() {
    setBusy(true);
    try {
      // Foto dikecilkan di perangkat dan dikirim bersama tanda lunas: satu permintaan, satu transaksi.
      const proofImage = proof ? await proofImagePayload(proof) : undefined;
      const result = await call("markSettlementPaid", {
        groupId,
        settlementId: settlement.id,
        ...(note.trim() ? { note: note.trim() } : {}),
        ...(proofImage ? { proof: proofImage } : {}),
      });
      setDone(result.status);
      toast.success(result.status === "claimed" ? `Ditandai sudah transfer. Menunggu konfirmasi ${toName}.` : "Transfer lunas");
      window.setTimeout(() => {
        onOpenChange(false);
        setDone(null);
      }, 1200);
    } catch (error) {
      toast.error(error instanceof ImageError ? error.message : toCallError(error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <ResponsiveSheet
      open={open}
      onOpenChange={onOpenChange}
      title={mode === "claim" ? "Lunasi" : "Tandai diterima"}
      description={
        mode === "claim"
          ? `Transfer ${formatRupiah(settlement.amount)} ke ${toName} lewat bank atau e-wallet, lalu tekan tombol di bawah. ${toName} akan mengonfirmasi uangnya sudah masuk.`
          : `${iAmPayer ? "Kamu" : (from?.displayName ?? "Anggota")} transfer ${formatRupiah(settlement.amount)} ke ${toName}. Tandai bila uangnya sudah diterima.`
      }
    >
      <AnimatePresence mode="wait" initial={false}>
        {done ? (
          <motion.div
            key="done"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            className="flex flex-col items-center gap-3 py-8"
          >
            <CheckDraw className="size-14" />
            <p className="text-base font-semibold">{done === "claimed" ? `Menunggu konfirmasi ${toName}` : "Lunas"}</p>
          </motion.div>
        ) : (
          <motion.div key="form" exit={{ opacity: 0 }} className="flex flex-col gap-5 pb-2">
            {mode === "claim" && to && (
              <div className="flex flex-col gap-2">
                <p className="text-sm font-semibold">Transfer ke {to.displayName}</p>
                <PaymentMethodsList methods={to.paymentMethods} ownerName={to.displayName} />
              </div>
            )}

            <div className="flex flex-col gap-2">
              <Label htmlFor="paid-note">Catatan (opsional)</Label>
              <Textarea
                id="paid-note"
                value={note}
                maxLength={LIMITS.noteMax}
                onChange={(e) => setNote(e.target.value)}
                placeholder="mis. Sudah transfer via BCA jam 14.00"
                className="min-h-20 text-base"
              />
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-sm font-semibold">Bukti bayar (opsional)</span>
              <input
                ref={fileInput}
                type="file"
                accept="image/*"
                className="sr-only"
                aria-label="Pilih foto bukti bayar"
                onChange={(e) => pickProof(e.target.files?.[0])}
              />
              {preview ? (
                <div className="relative w-fit">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={preview} alt="Pratinjau bukti bayar" className="h-32 rounded-xl object-cover" />
                  <Button
                    size="icon-sm"
                    variant="secondary"
                    className="absolute top-1.5 right-1.5"
                    aria-label="Hapus bukti"
                    onClick={() => {
                      setProof(null);
                      if (preview) URL.revokeObjectURL(preview);
                      setPreview(null);
                    }}
                  >
                    <XIcon />
                  </Button>
                </div>
              ) : (
                <Button variant="outline" className="w-fit" onClick={() => fileInput.current?.click()}>
                  <CameraIcon /> Lampirkan foto
                </Button>
              )}
              <p className="text-xs text-muted-foreground">
                Hanya kamu, {mode === "claim" ? toName : (from?.displayName ?? "pengirim")}, dan admin yang bisa melihat bukti ini. Bukti
                dihapus otomatis saat grup ditutup.
              </p>
            </div>

            <Button size="lg" onClick={submit} disabled={busy}>
              {busy ? <Spinner /> : null}
              {busy ? "Menyimpan…" : mode === "claim" ? "Saya sudah transfer" : "Uang sudah diterima"}
            </Button>
          </motion.div>
        )}
      </AnimatePresence>
    </ResponsiveSheet>
  );
}
