import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Plus_Jakarta_Sans } from "next/font/google";
import { Providers } from "@/components/providers";
import { THEME_INIT_SCRIPT } from "@/hooks/use-theme";
import "./globals.css";

/*
 * Plus Jakarta Sans: dirancang untuk identitas kota Jakarta — wajah huruf dari dunia
 * penggunanya sendiri, ramah tetapi rapi, dengan angka tabular untuk nominal rupiah.
 */
const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  display: "swap",
});

const display = Bricolage_Grotesque({
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Tally — patungan tanpa ribet",
    template: "%s · Tally",
  },
  description:
    "Catat siapa bayar apa bareng teman kos atau teman trip. Tally menghitung siapa berutang ke siapa, lengkap dengan PB1 dan service, lalu bikin daftar transfer yang bisa ditandai lunas.",
  applicationName: "Tally",
  appleWebApp: { capable: true, title: "Tally", statusBarStyle: "default" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5f3ea" },
    { media: "(prefers-color-scheme: dark)", color: "#14241d" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id" data-theme="light" className={`${jakarta.variable} ${display.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-dvh">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
