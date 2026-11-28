import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Default Next.js 16.4: static shell + streaming, dan rute sebelumnya disimpan sebagai
  // <Activity> tersembunyi (efek — termasuk listener Firestore — dibersihkan saat tersembunyi).
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    // Validasi "instant navigation" (dev) mengandaikan halaman dirender di server. Area
    // aplikasi Tally sengaja dirender di peramban (sesi Firebase Auth + listener Firestore,
    // CLAUDE.md §3), jadi validasi hanya dijalankan untuk segmen yang memintanya lewat
    // `export const instant`. Kerangka statis tetap dikirim server lebih dulu.
    instantInsights: { validationLevel: "manual-warning" },
  },
  // packages/core & packages/server ditulis dalam TypeScript (tanpa build); Next mentranspilasinya.
  // firebase-admin (dipakai packages/server) otomatis dieksternalkan Next di sisi server.
  transpilePackages: ["@tally/core", "@tally/server"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" },
          { key: "X-Frame-Options", value: "DENY" },
          {
            key: "Content-Security-Policy",
            value: "base-uri 'none'; object-src 'none'; frame-ancestors 'none'; form-action 'self'",
          },
        ],
      },
      {
        // Service worker FCM harus bisa mengontrol seluruh origin.
        source: "/firebase-messaging-sw.js",
        headers: [
          { key: "Service-Worker-Allowed", value: "/" },
          { key: "Cache-Control", value: "no-cache" },
        ],
      },
    ];
  },
};

export default nextConfig;
