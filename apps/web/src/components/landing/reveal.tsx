"use client";

import { motion } from "motion/react";
import { useState, type ReactNode } from "react";

/** Konten tersedia sejak HTML pertama. Animasi CSS dipicu sekali saat elemen terlihat. */
export function Reveal({ children, className, as = "div" }: {
  children: ReactNode;
  className?: string;
  as?: "div" | "li";
}) {
  const [entered, setEntered] = useState(false);
  const Component = motion[as];
  return (
    <Component
      className={className}
      data-revealed={entered || undefined}
      viewport={{ once: true, amount: 0.2 }}
      onViewportEnter={() => setEntered(true)}
    >
      {children}
    </Component>
  );
}
