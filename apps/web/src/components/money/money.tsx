"use client";

import { cn } from "cn";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { formatRupiah, formatRupiahSigned } from "@tally/core";
import { DURATION, EASE_OUT } from "@/lib/motion";

type Tone = "auto" | "neutral" | "positive" | "negative";

function toneClass(value: number, tone: Tone) {
  if (tone === "neutral") return "";
  if (tone === "positive" || (tone === "auto" && value > 0)) return "text-positive";
  if (tone === "negative" || (tone === "auto" && value < 0)) return "text-negative";
  return "";
}

/** Nominal rupiah dengan angka tabular. Warna hanya untuk arti (menerima/membayar). */
export function Money({
  value,
  signed = false,
  tone = "neutral",
  className,
}: {
  value: number;
  signed?: boolean;
  tone?: Tone;
  className?: string;
}) {
  return (
    <span className={cn("money whitespace-nowrap", toneClass(value, tone), className)}>
      {signed ? formatRupiahSigned(value) : formatRupiah(value)}
    </span>
  );
}

/**
 * Nominal yang bisa berubah secara realtime (saldo). Aturan CLAUDE.md §8: angka TIDAK
 * "berlari"; nilai akhir langsung tampil jelas, lalu perubahan dijelaskan dengan
 * sorotan singkat dan chip selisih ("+Rp50.000") yang memudar.
 */
export function MoneyChange({
  value,
  signed = true,
  tone = "auto",
  showDelta = true,
  className,
}: {
  value: number;
  signed?: boolean;
  tone?: Tone;
  /** false: hanya sorotan (untuk baris sempit, agar lebar baris tidak berubah). */
  showDelta?: boolean;
  className?: string;
}) {
  const previous = useRef(value);
  const [change, setChange] = useState<{ id: number; delta: number } | null>(null);

  useEffect(() => {
    const delta = value - previous.current;
    previous.current = value;
    if (delta === 0) return;
    const id = Date.now();
    setChange({ id, delta });
    const timer = window.setTimeout(() => setChange((c) => (c?.id === id ? null : c)), 2200);
    return () => window.clearTimeout(timer);
  }, [value]);

  return (
    <span className={cn("relative inline-flex flex-wrap items-baseline gap-x-2 gap-y-1", className)}>
      <span className="relative">
        {change && (
          <span
            key={change.id}
            aria-hidden
            className="pointer-events-none absolute -inset-x-1.5 -inset-y-0.5 animate-flash rounded-md bg-primary/15"
          />
        )}
        <Money value={value} signed={signed} tone={tone} />
      </span>
      <AnimatePresence>
        {change && showDelta && (
          <motion.span
            key={change.id}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0, transition: { duration: DURATION.base, ease: EASE_OUT } }}
            exit={{ opacity: 0, transition: { duration: DURATION.slow } }}
            className={cn(
              "money rounded-full px-1.5 py-0.5 text-xs font-semibold",
              change.delta > 0 ? "bg-positive-soft text-positive-ink" : "bg-negative-soft text-negative-ink",
            )}
          >
            <span className="sr-only">berubah </span>
            {formatRupiahSigned(change.delta)}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
}
