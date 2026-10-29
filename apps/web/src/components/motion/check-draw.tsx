"use client";

import { motion } from "motion/react";
import { EASE_OUT } from "@/lib/motion";

/**
 * Centang yang "digambar" (pathLength) — konfirmasi aksi seperti tandai lunas.
 * 250 ms, hanya stroke-dashoffset + opacity (tidak memicu layout).
 */
export function CheckDraw({ className = "size-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden>
      <motion.circle
        cx="12"
        cy="12"
        r="10"
        className="fill-positive-soft"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.15 }}
      />
      <motion.path
        d="M7 12.5 10.5 16 17 8.5"
        className="stroke-positive"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: 0, opacity: 0 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ duration: 0.25, ease: EASE_OUT, delay: 0.05 }}
      />
    </svg>
  );
}
