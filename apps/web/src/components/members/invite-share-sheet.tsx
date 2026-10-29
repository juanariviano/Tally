"use client";

import { CheckIcon, CopyIcon, MessageCircleIcon, Share2Icon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { ResponsiveSheet } from "@/components/layout/responsive-sheet";
import { Button } from "@/components/ui/button";
import { formatShortDate, todayIso } from "@/lib/dates";

/**
 * Menampilkan tautan undangan SEKALI. Server hanya menyimpan hash token, jadi bila tautan
 * hilang, buat tautan baru (yang lama bisa dicabut).
 */
export function InviteShareSheet({
  open,
  onOpenChange,
  groupName,
  token,
  expiresAt,
  claimName,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  groupName: string;
  token: string;
  expiresAt: string;
  claimName: string | null;
}) {
  const [copied, setCopied] = useState(false);
  const url = typeof window === "undefined" ? `/join/${token}` : `${window.location.origin}/join/${token}`;
  const message = claimName
    ? `Hai ${claimName}! Ini tautan untuk masuk ke grup "${groupName}" di Tally sebagai ${claimName}: ${url}`
    : `Yuk gabung grup "${groupName}" di Tally buat catat patungan. Cukup isi nama: ${url}`;
  const expiry = formatShortDate(todayIso(new Date(expiresAt)));

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      toast.success("Tautan disalin");
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      toast.error("Gagal menyalin. Tekan lama tautannya untuk menyalin manual.");
    }
  }

  return (
    <ResponsiveSheet
      open={open}
      onOpenChange={onOpenChange}
      title={claimName ? `Tautan klaim untuk ${claimName}` : "Tautan undangan"}
      description={
        claimName
          ? `Sekali pakai, berlaku sampai ${expiry}. Orang yang membukanya akan menjadi ${claimName} di grup ini.`
          : `Siapa pun yang punya tautan ini bisa bergabung sampai ${expiry}. Kamu bisa mencabutnya kapan saja.`
      }
    >
      <div className="flex flex-col gap-4 pb-2">
        <p className="money rounded-xl bg-raised px-4 py-3 text-sm break-all select-all">{url}</p>
        <div className="grid gap-2 sm:grid-cols-3">
          <Button onClick={copy} variant="secondary">
            {copied ? <CheckIcon /> : <CopyIcon />} {copied ? "Disalin" : "Salin"}
          </Button>
          <Button asChild variant="secondary">
            <a href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noreferrer">
              <MessageCircleIcon /> WhatsApp
            </a>
          </Button>
          {typeof navigator !== "undefined" && "share" in navigator && (
            <Button
              variant="secondary"
              onClick={() => navigator.share({ title: `Gabung ${groupName}`, text: message, url }).catch(() => undefined)}
            >
              <Share2Icon /> Bagikan
            </Button>
          )}
        </div>
        <p className="text-xs text-muted-foreground">
          Tautan hanya ditampilkan sekarang — Tally menyimpan versi teracaknya saja. Kalau hilang, buat tautan baru.
        </p>
      </div>
    </ResponsiveSheet>
  );
}
