"use client";

import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { loadProofImage } from "@/lib/images";

/**
 * Bukti bayar dibuka lewat SDK Firestore (settlementProofs/{id}), sehingga firestore.rules
 * diperiksa: hanya pembayar, penerima, dan admin yang berhasil memuatnya.
 */
export function ProofViewer({
  groupId,
  settlementId,
  open,
  onOpenChange,
}: {
  groupId: string;
  settlementId: string;
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!open) return;
    let objectUrl: string | null = null;
    let cancelled = false;
    loadProofImage(groupId, settlementId)
      .then((u) => {
        objectUrl = u;
        if (!cancelled) setUrl(u);
      })
      .catch(() => !cancelled && setError(true));
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [open, groupId, settlementId]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Bukti bayar</DialogTitle>
          <DialogDescription>Hanya terlihat oleh pembayar, penerima, dan admin grup.</DialogDescription>
        </DialogHeader>
        {error ? (
          <p className="text-sm text-negative">Bukti tidak bisa dibuka — mungkin kamu tidak punya akses.</p>
        ) : url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt="Bukti bayar" className="max-h-[70dvh] w-full rounded-xl object-contain" />
        ) : (
          <span className="block h-72 animate-pulse rounded-xl bg-muted" />
        )}
      </DialogContent>
    </Dialog>
  );
}
