import { handleApiRequest } from "@tally/server";

/**
 * Semua endpoint Tally: POST /api/<nama> → packages/server (ADR 0009). Verifikasi token ID,
 * App Check, Zod, policies, dan transaksi Firestore terjadi di sana, bukan di file ini.
 * Hanya POST yang diekspor, jadi metode lain otomatis 405 dan tidak pernah di-cache.
 */
export async function POST(request: Request, { params }: { params: Promise<{ fn: string }> }) {
  const { fn } = await params;
  return handleApiRequest(fn, request);
}

/** Scan struk bisa menunggu AI ±45 detik; batas paket Hobby Vercel 300 detik. */
export const maxDuration = 60;
