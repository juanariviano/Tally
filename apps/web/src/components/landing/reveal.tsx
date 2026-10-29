"use client";

import { motion } from "motion/react";
import type { ReactNode } from "react";
import { EASE_OUT } from "@/lib/motion";

/**
 * Bagian halaman muncul saat masuk layar: naik 20px + opacity, sekali saja, berurutan
 * 70 ms per elemen (taste-skill motion step). Dengan "kurangi gerakan", MotionConfig
 * membuang geseran dan hanya menyisakan fade. Tanpa JS, <noscript> di halaman menampilkan
 * semua konten (data-reveal) — konten tidak pernah terkunci di balik animasi.
 */
export function Reveal({
  children,
  delay = 0,
  className,
  as = "div",
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
  as?: "div" | "li" | "section";
}) {
  const Component = motion[as];
  return (
    <Component
      data-reveal
      className={className}
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.25 }}
      transition={{ duration: 0.4, ease: EASE_OUT, delay: delay * 0.07 }}
    >
      {children}
    </Component>
  );
}
