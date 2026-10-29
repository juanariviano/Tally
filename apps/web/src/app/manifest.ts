import type { MetadataRoute } from "next";

/**
 * Manifest PWA. Penting untuk iPhone: web push hanya berjalan bila Tally ditambahkan ke
 * Layar Utama (Bagikan → Tambah ke Layar Utama).
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Tally — patungan tanpa ribet",
    short_name: "Tally",
    description: "Catat pengeluaran bersama, hitung siapa berutang ke siapa, dan tandai transfer lunas.",
    lang: "id",
    start_url: "/groups",
    scope: "/",
    display: "standalone",
    background_color: "#f8fafc",
    theme_color: "#047857",
    icons: [
      { src: "/pwa-icon/192", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/pwa-icon/512", sizes: "512x512", type: "image/png", purpose: "maskable" },
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
    ],
  };
}
