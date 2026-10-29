/**
 * Gambar dari body permintaan (base64) → Buffer yang sudah diperiksa. Menggantikan pemeriksaan
 * `contentType` dan ukuran di storage.rules (ADR 0009). `mimeType` dari klien tidak dipercaya:
 * byte awal file ("magic bytes") harus cocok dengan format yang diklaim.
 */
import { ApiError } from "./errors";

const HEIF_BRANDS = new Set(["heic", "heix", "hevc", "hevx", "heim", "heis", "mif1", "msf1"]);

const SIGNATURES: Record<string, (b: Buffer) => boolean> = {
  "image/jpeg": (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  "image/png": (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  "image/webp": (b) => b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP",
  "image/heic": (b) => b.toString("latin1", 4, 8) === "ftyp" && HEIF_BRANDS.has(b.toString("latin1", 8, 12)),
  "image/heif": (b) => b.toString("latin1", 4, 8) === "ftyp" && HEIF_BRANDS.has(b.toString("latin1", 8, 12)),
};

export function decodeImage(image: { mimeType: string; dataBase64: string }, maxBytes: number): Buffer {
  const data = Buffer.from(image.dataBase64, "base64");
  if (data.length === 0 || data.length > maxBytes) {
    throw new ApiError("invalid-argument", `Ukuran foto maksimal ${Math.round(maxBytes / 1024)} KB.`);
  }
  const matches = SIGNATURES[image.mimeType];
  if (!matches || !matches(data)) {
    throw new ApiError("invalid-argument", "File ini bukan foto yang valid. Coba pilih foto lain.");
  }
  return data;
}
