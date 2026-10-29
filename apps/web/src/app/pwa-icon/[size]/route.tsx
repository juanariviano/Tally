import { ImageResponse } from "next/og";
import { BrandIcon } from "@/lib/brand-icon";

const SIZES = [96, 192, 512] as const;

export function generateStaticParams() {
  return SIZES.map((size) => ({ size: String(size) }));
}

/** /pwa-icon/192 → PNG 192×192 (manifest & ikon notifikasi). */
export async function GET(_request: Request, context: RouteContext<"/pwa-icon/[size]">) {
  const { size: raw } = await context.params;
  const size = SIZES.find((s) => String(s) === raw) ?? 192;
  return new ImageResponse(<BrandIcon size={size} maskable />, { width: size, height: size });
}
