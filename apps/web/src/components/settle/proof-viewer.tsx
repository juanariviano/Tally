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
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Bukti bayar</DialogTitle>
          <DialogDescription>Hanya terlihat oleh pembayar, penerima, dan admin grup.</DialogDescription>
        </DialogHeader>
        {open && <ProofImage key={`${groupId}:${settlementId}`} groupId={groupId} settlementId={settlementId} />}
      </DialogContent>
    </Dialog>
  );
}

function ProofImage({ groupId, settlementId }: { groupId: string; settlementId: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let objectUrl: string | null = null;
    let cancelled = false;
    loadProofImage(groupId, settlementId)
      .then((u) => {
        if (cancelled) URL.revokeObjectURL(u);
        else {
          objectUrl = u;
          setUrl(u);
        }
      })
      .catch(() => !cancelled && setError(true));
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [groupId, settlementId]);

  if (error) return <p className="text-sm text-negative">Bukti tidak bisa dibuka — periksa koneksi dan aksesmu.</p>;
  if (!url) return <span className="block h-72 animate-pulse rounded-xl bg-muted" />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={url} alt="Bukti bayar" className="max-h-[70dvh] w-full rounded-xl object-contain" />;
}
