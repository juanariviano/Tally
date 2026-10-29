import { cn } from "cn";
import { CloudOffIcon, RotateCwIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";

/**
 * Keadaan kosong: bingkai dan judul tetap ada, satu kalimat penjelas, dan aksi pertama
 * diletakkan di tempat data akan muncul (taste-skill app rules §11). Tanpa ilustrasi.
 */
export function EmptyState({
  title,
  children,
  action,
  className,
}: {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-start gap-3 rounded-2xl border border-dashed border-input/60 px-5 py-6",
        className,
      )}
    >
      <div className="flex flex-col gap-1">
        <p className="text-[0.9375rem] font-semibold">{title}</p>
        {children && <p className="text-sm text-muted-foreground">{children}</p>}
      </div>
      {action}
    </div>
  );
}

/** Error di dalam blok yang gagal (bukan banner layar penuh), dengan tombol coba lagi. */
export function ErrorBlock({ message, onRetry, className }: { message: string; onRetry?: () => void; className?: string }) {
  return (
    <div className={cn("flex items-center justify-between gap-3 rounded-2xl bg-negative-soft px-4 py-3", className)} role="alert">
      <p className="text-sm text-negative-ink">{message}</p>
      {onRetry && (
        <Button size="sm" variant="ghost" onClick={onRetry} className="text-negative-ink">
          <RotateCwIcon /> Coba lagi
        </Button>
      )}
    </div>
  );
}

export function OfflineNotice({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "flex items-center gap-2 rounded-xl border border-warning-line bg-warning-soft px-3 py-2 text-xs font-medium text-warning-ink",
        className,
      )}
      role="status"
    >
      <CloudOffIcon className="size-3.5 shrink-0" />
      Sedang offline. Data dari cache perangkat; transaksi baru dikirim saat sinyal kembali.
    </div>
  );
}

/** Kerangka memuat: bentuk akhir dengan batang abu-abu seukuran nilai aslinya. */
export function SkeletonLine({ className }: { className?: string }) {
  return <span className={cn("block animate-pulse rounded-md bg-muted", className)} />;
}
