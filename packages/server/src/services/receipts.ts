/**
 * scanReceipt: foto struk (dikirim langsung di body, ADR 0009) → model vision → JSON terstruktur.
 * Foto hanya ada di memori selama permintaan ini; tidak pernah disimpan.
 *
 * Pertahanan berlapis:
 *   - hanya anggota grup yang masih open; foto harus benar-benar gambar (magic bytes) ≤ 3 MB;
 *   - kuota scan per pengguna per hari (penghitung di Firestore);
 *   - kunci API di Secret Manager, tidak pernah dikirim ke klien;
 *   - hasil AI dibulatkan ke integer rupiah, divalidasi Zod, lalu dicek konsistensinya
 *     (item = subtotal, subtotal + pajak + service − diskon = total). Bila tidak cocok,
 *     `needsReview: true` dan pengguna wajib mengoreksi di layar sebelum menyimpan.
 * Hasil scan TIDAK disimpan otomatis; transaksi baru dibuat lewat addTransaction.
 */
import { ApiError } from "../lib/errors";
import { logger } from "../lib/logger";
import type { Timestamp } from "firebase-admin/firestore";
import {
  LIMITS,
  checkReceipt,
  scannedReceiptSchema,
  type AiReceipt,
  type GroupDoc,
  type MemberDoc,
  type ScanReceiptResult,
  type ScannedReceipt,
  type scanReceiptInputSchema,
} from "@tally/core";
import type { z } from "zod";
import { ReceiptReadError, type ReceiptReader } from "../ai/reader";
import { decodeImage } from "../lib/images";
import { groupRef, membersCol } from "../lib/refs";
import { todayInJakarta } from "../lib/time";
import { assertGroupExists, assertGroupOpen, assertMember, type Actor } from "../policies";
import { enforceRateLimit } from "./rateLimit";

const toRupiah = (value: number) => Math.max(0, Math.round(value));

/** Membulatkan angka dari model ke integer rupiah dan membuang item kosong. */
export function normalizeAiReceipt(ai: AiReceipt): ScannedReceipt {
  const items = ai.items
    .map((item) => ({
      name: item.name.trim().slice(0, LIMITS.titleMax) || "Item",
      quantity: Math.max(1, Math.round(item.quantity || 1)),
      total: toRupiah(item.total),
    }))
    .filter((item) => item.total > 0);
  return scannedReceiptSchema.parse({
    merchant: ai.merchant?.trim().slice(0, LIMITS.titleMax) || null,
    date: ai.date && /^\d{4}-\d{2}-\d{2}$/.test(ai.date) ? ai.date : null,
    items,
    subtotal: toRupiah(ai.subtotal),
    tax: toRupiah(ai.tax),
    service: toRupiah(ai.service),
    discount: toRupiah(ai.discount),
    otherCharges: toRupiah(ai.otherCharges),
    total: toRupiah(ai.total),
  });
}

export async function scanReceipt(
  actor: Actor,
  input: z.output<typeof scanReceiptInputSchema>,
  reader: ReceiptReader,
  dailyLimit: number,
): Promise<ScanReceiptResult> {
  const [groupSnap, membersSnap] = await Promise.all([groupRef(input.groupId).get(), membersCol(input.groupId).get()]);
  const group = groupSnap.data() as GroupDoc<Timestamp> | undefined;
  assertGroupExists(group);
  const members = membersSnap.docs.map((d) => ({ id: d.id, ...(d.data() as MemberDoc<Timestamp>) }));
  assertMember(members, actor.uid);
  assertGroupOpen(group);
  // Diperiksa sebelum kuota: file yang salah tidak menghabiskan jatah scan harian.
  const image = decodeImage(input.image, LIMITS.maxScanBytes);

  const quota = await enforceRateLimit(
    `scan_${actor.uid}_${todayInJakarta()}`,
    dailyLimit,
    24 * 60 * 60,
    `Batas ${dailyLimit} scan struk per hari sudah tercapai. Isi manual atau coba besok.`,
  );

  let ai: AiReceipt;
  try {
    ai = await reader.read(image, input.image.mimeType);
  } catch (error) {
    logger.warn("Pembacaan struk gagal", { error: String(error) });
    if (error instanceof ReceiptReadError && error.kind === "unreadable") {
      throw new ApiError("failed-precondition", "Struk tidak terbaca. Coba foto ulang dengan cahaya cukup, atau isi manual.");
    }
    throw new ApiError("unavailable", "Layanan pembaca struk sedang bermasalah. Coba lagi atau isi manual.");
  }
  if (!ai.isReceipt) {
    throw new ApiError("failed-precondition", "Foto ini sepertinya bukan struk. Coba foto ulang struknya.");
  }

  const receipt = normalizeAiReceipt(ai);
  const check = checkReceipt(receipt);
  return { receipt, issues: check.issues, needsReview: !check.ok || receipt.items.length === 0, remainingToday: quota.remaining };
}
