import { ViewTransition, type ReactNode } from "react";

/**
 * Transisi halaman memakai React <ViewTransition> (Next 16 + View Transitions API).
 * Arah ditentukan tipe navigasi pada <Link transitionTypes={[...]}>:
 *   nav-forward  → masuk lebih dalam (daftar → detail), konten bergeser ke kiri
 *   nav-back     → kembali, konten bergeser ke kanan
 *   nav-tab      → pindah tab dalam grup, crossfade + naik 8px
 * Navigasi tanpa tipe (tombol back peramban, refresh) tidak beranimasi.
 * Pasang di setiap page.tsx, bukan di layout (layout tidak di-unmount).
 * CSS animasinya ada di globals.css, termasuk versi reduced-motion.
 */
const TYPES = {
  "nav-forward": "nav-forward",
  "nav-back": "nav-back",
  "nav-tab": "nav-tab",
  default: "none",
};

export function PageTransition({ children }: { children: ReactNode }) {
  return (
    <ViewTransition enter={TYPES} exit={TYPES} default="none">
      {children}
    </ViewTransition>
  );
}
