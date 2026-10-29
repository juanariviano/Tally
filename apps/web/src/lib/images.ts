"use client";

/**
 * Foto struk & bukti bayar tanpa Cloud Storage (ADR 0009). Foto dikecilkan dulu di perangkat
 * (hemat kuota data, cepat di sinyal lemah), lalu dikirim sebagai base64 di body permintaan API.
 *
 *  - Struk: hanya dibaca AI di server, lalu dibuang.
 *  - Bukti bayar: disimpan server di groups/{g}/settlementProofs/{id} dan dibuka lewat SDK
 *    Firestore, sehingga firestore.rules diperiksa (hanya pembayar, penerima, admin).
 * Server tetap memeriksa ukuran dan isi file (magic bytes); batas di sini hanya agar cepat gagal.
 */
import { doc, getDoc, type Bytes } from "firebase/firestore";
import { LIMITS, PROOF_IMAGE_TYPES, SCAN_IMAGE_TYPES } from "@tally/core";
import { getFirebase } from "./firebase/client";

export class ImageError extends Error {}

export interface ImagePayload {
  mimeType: string;
  dataBase64: string;
}

export async function compressImage(file: File, maxSide = 1600, quality = 0.82): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("canvas");
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
    if (!blob) throw new Error("toBlob");
    return blob;
  } catch {
    // Format yang tidak bisa didekode peramban (mis. HEIC di Chrome) → kirim apa adanya.
    return file;
  }
}

function toBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

function assertImage(file: File) {
  if (!file.type.startsWith("image/")) throw new ImageError("File harus berupa foto.");
}

/** Foto struk untuk scanReceipt (maks 3 MB setelah dikecilkan). */
export async function scanImagePayload(file: File): Promise<ImagePayload> {
  assertImage(file);
  const blob = await compressImage(file);
  const mimeType = blob.type || file.type;
  if (!(SCAN_IMAGE_TYPES as readonly string[]).includes(mimeType)) throw new ImageError("Format foto tidak didukung. Pakai JPEG atau PNG.");
  if (blob.size > LIMITS.maxScanBytes) throw new ImageError("Foto struk terlalu besar (maks 3 MB).");
  return { mimeType, dataBase64: await toBase64(blob) };
}

/**
 * Bukti bayar (maks 700 KB, disimpan di dokumen Firestore). Dikecilkan bertahap sampai muat;
 * tangkapan layar transfer biasanya sudah muat di percobaan pertama.
 */
export async function proofImagePayload(file: File): Promise<ImagePayload> {
  assertImage(file);
  for (const [maxSide, quality] of [
    [1280, 0.75],
    [1000, 0.6],
    [800, 0.5],
  ] as const) {
    const blob = await compressImage(file, maxSide, quality);
    const mimeType = blob.type || file.type;
    if (!(PROOF_IMAGE_TYPES as readonly string[]).includes(mimeType)) {
      throw new ImageError("Format foto tidak didukung. Pakai tangkapan layar atau foto JPEG/PNG.");
    }
    if (blob.size <= LIMITS.maxProofBytes) return { mimeType, dataBase64: await toBase64(blob) };
  }
  throw new ImageError("Foto bukti terlalu besar. Coba tangkapan layar saja.");
}

/**
 * Membuka bukti bayar lewat SDK Firestore (firestore.rules diperiksa: pembayar, penerima, admin).
 * Kembalian: object URL; panggil URL.revokeObjectURL saat tidak dipakai.
 */
export async function loadProofImage(groupId: string, settlementId: string): Promise<string> {
  const { db } = getFirebase();
  const snap = await getDoc(doc(db, "groups", groupId, "settlementProofs", settlementId));
  const data = snap.data() as { data?: Bytes; mimeType?: string } | undefined;
  if (!data?.data) throw new ImageError("Bukti bayar tidak ditemukan.");
  // Salin ke ArrayBuffer biasa (BlobPart tidak menerima buffer yang mungkin SharedArrayBuffer).
  const bytes = new Uint8Array(data.data.toUint8Array());
  return URL.createObjectURL(new Blob([bytes], { type: data.mimeType ?? "image/jpeg" }));
}
