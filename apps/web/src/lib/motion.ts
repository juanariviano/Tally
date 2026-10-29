/**
 * Token gerak bersama (Motion). Aturan CLAUDE.md §8:
 *  - hanya transform & opacity;
 *  - umpan balik 150–250 ms, transisi ≤ 400 ms;
 *  - masuk ease-out, keluar ease-in dan lebih cepat;
 *  - MotionConfig reducedMotion="user" di root: transform dimatikan, opacity tetap (bertingkat).
 */
import type { Transition, Variants } from "motion/react";

export const EASE_OUT = [0.16, 1, 0.3, 1] as const;
export const EASE_IN = [0.4, 0, 1, 1] as const;

/** Pegas cepat tanpa pantulan berlebihan — untuk tekan, posisi daftar, toggle. */
export const SPRING_SNAPPY: Transition = { type: "spring", stiffness: 520, damping: 40, mass: 0.9 };
/** Pegas lembut untuk perubahan tata letak (layout) daftar. */
export const SPRING_LAYOUT: Transition = { type: "spring", stiffness: 380, damping: 36 };

export const DURATION = { fast: 0.15, base: 0.2, slow: 0.3 } as const;

/** Baris daftar yang masuk/keluar (transaksi baru, transfer lunas). */
export const listItem: Variants = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0, transition: { duration: DURATION.base, ease: EASE_OUT } },
  exit: { opacity: 0, y: -4, transition: { duration: DURATION.fast, ease: EASE_IN } },
};

/** Muncul berurutan singkat untuk isi kartu saat pertama dimuat (total < 300 ms). */
export const staggerChildren: Variants = {
  animate: { transition: { staggerChildren: 0.04, delayChildren: 0.02 } },
};

export const fadeRise: Variants = {
  initial: { opacity: 0, y: 6 },
  animate: { opacity: 1, y: 0, transition: { duration: DURATION.base, ease: EASE_OUT } },
};

export const TAP = { scale: 0.97 } as const;
