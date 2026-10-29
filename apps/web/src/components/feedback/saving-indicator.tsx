"use client";

import { cn } from "cn";
import { CheckIcon, CloudOffIcon, RefreshCwIcon, TriangleAlertIcon } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useOnline } from "@/hooks/use-online";
import { useOutbox } from "@/hooks/use-outbox";
import { formatRupiah } from "@tally/core";
import { DURATION, EASE_OUT } from "@/lib/motion";

type Phase = "idle" | "sending" | "waiting" | "failed" | "saved";

/**
 * Status penyimpanan yang selalu jelas (CLAUDE.md §8): menyimpan → tersimpan, atau
 * "menunggu sinyal" bila offline. Satu pil yang berganti isi (bukan pil baru tiap status),
 * jadi mata mengikuti objek yang sama.
 */
export function SavingIndicator({ groupId, className }: { groupId?: string; className?: string }) {
  const { items, retry, discard } = useOutbox();
  const online = useOnline();
  const scoped = groupId ? items.filter((i) => i.groupId === groupId) : items;
  const failed = scoped.filter((i) => i.status === "failed");
  const sending = scoped.some((i) => i.status === "sending");
  const waiting = scoped.filter((i) => i.status === "pending").length;

  const [justSaved, setJustSaved] = useState(false);
  const previousCount = useRef(scoped.length);
  useEffect(() => {
    if (previousCount.current > 0 && scoped.length === 0) {
      setJustSaved(true);
      const timer = window.setTimeout(() => setJustSaved(false), 1800);
      previousCount.current = scoped.length;
      return () => window.clearTimeout(timer);
    }
    previousCount.current = scoped.length;
  }, [scoped.length]);

  const phase: Phase = failed.length
    ? "failed"
    : sending
      ? "sending"
      : waiting
        ? "waiting"
        : justSaved
          ? "saved"
          : "idle";

  const content = {
    idle: null,
    sending: { icon: <RefreshCwIcon className="size-3.5 animate-spin" />, label: "Menyimpan…", tone: "bg-muted text-muted-foreground" },
    waiting: {
      icon: <CloudOffIcon className="size-3.5" />,
      label: online ? `Mengirim ulang · ${waiting}` : `Menunggu sinyal · ${waiting}`,
      tone: "border border-warning-line bg-warning-soft text-warning-ink",
    },
    failed: { icon: <TriangleAlertIcon className="size-3.5" />, label: "Gagal disimpan", tone: "bg-negative-soft text-negative-ink" },
    saved: { icon: <CheckIcon className="size-3.5" />, label: "Tersimpan", tone: "bg-positive-soft text-positive-ink" },
  }[phase];

  const pill = content && (
    <motion.span
      key="pill"
      layout
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1, transition: { duration: DURATION.base, ease: EASE_OUT } }}
      exit={{ opacity: 0, scale: 0.96, transition: { duration: DURATION.fast } }}
      className={cn("inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold", content.tone)}
      role="status"
      aria-live="polite"
    >
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={phase}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: DURATION.fast }}
          className="inline-flex items-center gap-1.5"
        >
          {content.icon}
          {content.label}
        </motion.span>
      </AnimatePresence>
    </motion.span>
  );

  if (phase === "failed" || phase === "waiting") {
    return (
      <div className={className}>
        <Popover>
          <PopoverTrigger asChild>
            <button type="button" className="rounded-full" aria-label="Status penyimpanan">
              {pill}
            </button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-80">
          <div className="flex flex-col gap-3">
            <p className="text-sm text-muted-foreground">
              {phase === "waiting"
                ? "Transaksi ini tersimpan di perangkatmu dan akan dikirim otomatis saat ada sinyal."
                : "Transaksi berikut ditolak server. Periksa lalu buat ulang, atau buang."}
            </p>
            <ul className="flex flex-col gap-2">
              {scoped.map((item) => (
                <li key={item.id} className="flex items-start justify-between gap-3 rounded-lg bg-muted px-3 py-2">
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">{item.input.title}</span>
                    <span className="block text-xs text-muted-foreground">
                      {formatRupiah(item.input.total)}
                      {item.error ? ` · ${item.error}` : ""}
                    </span>
                  </span>
                  {item.status === "failed" && (
                    <Button size="xs" variant="ghost" onClick={() => discard(item.id)}>
                      Buang
                    </Button>
                  )}
                </li>
              ))}
            </ul>
            <Button size="sm" variant="secondary" onClick={retry} disabled={!online}>
              <RefreshCwIcon /> Coba kirim sekarang
            </Button>
          </div>
          </PopoverContent>
        </Popover>
      </div>
    );
  }

  return (
    <div className={className}>
      <AnimatePresence>{pill}</AnimatePresence>
    </div>
  );
}
