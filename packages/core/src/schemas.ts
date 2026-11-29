/**
 * Skema Zod bersama: dipakai form di klien (React Hook Form) DAN validasi input di
 * server (`packages/server`). Satu sumber kebenaran untuk aturan input.
 *
 * Prinsip keamanan: semua objek memakai `z.strictObject`, jadi field yang tidak dikenal
 * (misalnya `uid`, `createdBy`, `role`) ditolak. Identitas selalu diambil server dari
 * token ID yang sudah diverifikasi, tidak pernah dari body.
 */
import { z } from "zod";
import { CATEGORY_IDS, LIMITS } from "./constants";
import { formatRupiah } from "./format";

// Karakter kontrol & format (mis. zero-width, RTL override) tidak boleh ada di teks yang ditampilkan.
const CONTROL_CHARS = /[\p{Cc}\p{Cf}]/u;

function textSchema(max: number, label: string) {
  return z
    .string()
    .trim()
    .min(1, `${label} wajib diisi.`)
    .max(max, `${label} maksimal ${max} karakter.`)
    .refine((s) => !CONTROL_CHARS.test(s), `${label} berisi karakter yang tidak diizinkan.`)
    .transform((s) => s.replace(/\s+/g, " "));
}

function unique(values: readonly string[]): boolean {
  return new Set(values).size === values.length;
}

// ── Primitif ───────────────────────────────────────────────────────────────────────────

/** Integer rupiah aman (≤ 2^53 − 1) dan ≥ 0. `z.int()` sudah menolak desimal & angka tak aman. */
export const rupiahSchema = z.int("Nominal harus bilangan bulat rupiah.").min(0, "Nominal tidak boleh negatif.");
export const positiveRupiahSchema = z.int("Nominal harus bilangan bulat rupiah.").min(1, "Nominal harus lebih dari Rp0.");

export const idSchema = z.string().regex(/^[A-Za-z0-9_-]{1,128}$/, "ID tidak valid.");
/** ID permintaan dari klien untuk idempotensi (mis. crypto.randomUUID()). */
export const requestIdSchema = z.string().regex(/^[A-Za-z0-9_-]{16,64}$/, "ID permintaan tidak valid.");
/** Token undangan: 32 byte acak (256 bit) dalam base64url = 43 karakter. */
export const inviteTokenSchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/, "Tautan undangan tidak valid.");
/** ID dokumen undangan = SHA-256 token dalam heksadesimal. */
export const inviteIdSchema = z.string().regex(/^[a-f0-9]{64}$/, "ID undangan tidak valid.");

export const displayNameSchema = textSchema(LIMITS.displayNameMax, "Nama");
export const whatsAppPhoneSchema = z.string().trim().max(32, "Nomor WhatsApp maksimal 32 karakter.")
  .regex(/^\+?[0-9][0-9 ()-]*$/, "Masukkan nomor WhatsApp yang valid.")
  .transform((value) => value.replace(/[ ()-]/g, "").replace(/^\+/, "").replace(/^0/, "62"))
  .pipe(z.string().regex(/^628[1-9][0-9]{6,10}$/, "Masukkan nomor WhatsApp Indonesia (08 atau +628)."));

export const markNotificationReadInputSchema = z.strictObject({ notificationId: idSchema });

export const groupNameSchema = textSchema(LIMITS.groupNameMax, "Nama grup");
export const titleSchema = textSchema(LIMITS.titleMax, "Judul");
export const noteSchema = z
  .string()
  .trim()
  .max(LIMITS.noteMax, `Catatan maksimal ${LIMITS.noteMax} karakter.`)
  .refine((s) => !CONTROL_CHARS.test(s), "Catatan berisi karakter yang tidak diizinkan.");
export const categorySchema = z.enum(CATEGORY_IDS);
export const isoDateSchema = z.iso.date("Tanggal harus berformat YYYY-MM-DD.");

// ── Gambar di body permintaan (ADR 0009: tanpa Cloud Storage) ─────────────────────────

/** HEIC/HEIF boleh untuk scan (dibaca AI), tidak untuk bukti bayar (tidak tampil di semua peramban). */
export const SCAN_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"] as const;
export const PROOF_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

const BASE64 = /^[A-Za-z0-9+/]*={0,2}$/;

/**
 * Batas ukuran diperiksa dari panjang teks base64 (4 karakter per 3 byte), sebelum
 * di-decode. Server tetap memeriksa ukuran byte dan "magic bytes" formatnya.
 */
function imageSchema(types: readonly [string, ...string[]], maxBytes: number, label: string) {
  const maxKb = Math.round(maxBytes / 1024);
  return z.strictObject({
    mimeType: z.enum(types, `${label} harus berupa foto (${types.map((t) => t.slice(6).toUpperCase()).join(", ")}).`),
    dataBase64: z
      .string()
      .min(4, `${label} kosong.`)
      .max(Math.ceil(maxBytes / 3) * 4, `Ukuran ${label.toLowerCase()} maksimal ${maxKb >= 1024 ? `${maxKb / 1024} MB` : `${maxKb} KB`}.`)
      .refine((s) => s.length % 4 === 0 && BASE64.test(s), `${label} tidak valid.`),
  });
}

export const scanImageSchema = imageSchema(SCAN_IMAGE_TYPES, LIMITS.maxScanBytes, "Foto struk");
export const proofImageSchema = imageSchema(PROOF_IMAGE_TYPES, LIMITS.maxProofBytes, "Bukti bayar");

// ── Uang: payer & split ────────────────────────────────────────────────────────────────

export const allocationSchema = z.strictObject({ memberId: idSchema, amount: rupiahSchema });

export const payersSchema = z
  .array(z.strictObject({ memberId: idSchema, amount: positiveRupiahSchema }))
  .min(1, "Pilih siapa yang membayar.")
  .max(LIMITS.maxPayers)
  .refine((payers) => unique(payers.map((p) => p.memberId)), "Payer tidak boleh ganda.");

const memberIdListSchema = z
  .array(idSchema)
  .min(1, "Pilih minimal satu anggota.")
  .max(LIMITS.maxMembers)
  .refine(unique, "Anggota tidak boleh ganda.");

export const itemizedItemSchema = z.strictObject({
  name: textSchema(LIMITS.titleMax, "Nama item"),
  price: rupiahSchema,
  memberIds: memberIdListSchema,
});

export const splitSpecSchema = z.discriminatedUnion("mode", [
  z.strictObject({ mode: z.literal("self") }),
  z.strictObject({ mode: z.literal("equal"), memberIds: memberIdListSchema }),
  z.strictObject({ mode: z.literal("specific"), memberId: idSchema }),
  z.strictObject({
    mode: z.literal("exact"),
    amounts: z
      .array(allocationSchema)
      .min(1, "Isi nominal minimal satu orang.")
      .max(LIMITS.maxMembers)
      .refine((rows) => unique(rows.map((r) => r.memberId)), "Anggota tidak boleh ganda."),
  }),
  z.strictObject({
    mode: z.literal("itemized"),
    items: z.array(itemizedItemSchema).min(1, "Tambahkan minimal satu item.").max(LIMITS.maxItems),
  }),
]);

// ── Transaksi ──────────────────────────────────────────────────────────────────────────

const transactionFields = {
  title: titleSchema,
  total: positiveRupiahSchema,
  payers: payersSchema,
  split: splitSpecSchema,
  category: categorySchema.default("lainnya"),
  occurredAt: isoDateSchema.optional(),
  note: noteSchema.optional(),
};

interface TransactionShape {
  total: number;
  payers: { memberId: string; amount: number }[];
}

/** Pemeriksaan lintas field yang sama untuk tambah dan ubah transaksi. */
function checkTransaction(value: TransactionShape, ctx: z.RefinementCtx) {
  const paid = value.payers.reduce((sum, p) => sum + p.amount, 0);
  if (paid !== value.total) {
    ctx.addIssue({
      code: "custom",
      path: ["payers"],
      message: `Jumlah yang dibayar payer (${formatRupiah(paid)}) harus sama dengan total (${formatRupiah(value.total)}).`,
    });
  }
}

export const addTransactionInputSchema = z
  .strictObject({ groupId: idSchema, clientRequestId: requestIdSchema, ...transactionFields })
  .superRefine(checkTransaction);

export const updateTransactionInputSchema = z
  .strictObject({
    groupId: idSchema,
    transactionId: idSchema,
    expectedVersion: z.int().min(1),
    ...transactionFields,
  })
  .superRefine(checkTransaction);

export const deleteTransactionInputSchema = z.strictObject({
  groupId: idSchema,
  transactionId: idSchema,
  reason: noteSchema.optional(),
});

// ── Grup & anggota ─────────────────────────────────────────────────────────────────────

export const groupOnlyInputSchema = z.strictObject({ groupId: idSchema });

export const createGroupInputSchema = z.strictObject({
  clientRequestId: requestIdSchema,
  name: groupNameSchema,
  displayName: displayNameSchema,
  friendNames: z
    .array(displayNameSchema)
    .max(LIMITS.maxFriendNamesOnCreate, `Maksimal ${LIMITS.maxFriendNamesOnCreate} nama teman sekaligus.`)
    .refine((names) => unique(names.map((n) => n.toLowerCase())), "Nama teman tidak boleh ganda.")
    .default([]),
});

export const updateGroupInputSchema = z
  .strictObject({
    groupId: idSchema,
    name: groupNameSchema.optional(),
    reminderIntervalDays: z.int().min(0).max(LIMITS.maxReminderIntervalDays).optional(),
  })
  .refine((v) => v.name !== undefined || v.reminderIntervalDays !== undefined, "Tidak ada yang diubah.");

export const addMemberInputSchema = z.strictObject({ groupId: idSchema, displayName: displayNameSchema });

export const paymentMethodSchema = z.strictObject({
  kind: z.enum(["bank", "ewallet"]),
  provider: textSchema(30, "Nama bank/e-wallet"),
  accountNumber: z
    .string()
    .trim()
    .regex(/^[0-9][0-9 -]{3,33}$/, "Nomor rekening/HP hanya boleh angka, spasi, atau tanda hubung."),
  accountName: textSchema(60, "Nama pemilik rekening").optional(),
});

export const updateMemberInputSchema = z
  .strictObject({
    groupId: idSchema,
    memberId: idSchema,
    displayName: displayNameSchema.optional(),
    role: z.enum(["admin", "member"]).optional(),
    paymentMethods: z.array(paymentMethodSchema).max(LIMITS.maxPaymentMethods).optional(),
    whatsAppPhone: whatsAppPhoneSchema.nullable().optional(),
  })
  .refine(
    (v) => v.displayName !== undefined || v.role !== undefined || v.paymentMethods !== undefined || v.whatsAppPhone !== undefined,
    "Tidak ada yang diubah.",
  );

// ── Undangan ───────────────────────────────────────────────────────────────────────────

export const createInviteInputSchema = z.strictObject({
  groupId: idSchema,
  /** Isi untuk tautan klaim nama tertentu (sekali pakai). Kosong = undangan umum. */
  memberId: idSchema.nullable().optional(),
  expiresInDays: z.int().min(1).max(LIMITS.inviteMaxDays).default(LIMITS.inviteDefaultDays),
});

export const revokeInviteInputSchema = z.strictObject({ groupId: idSchema, inviteId: inviteIdSchema });
export const previewInviteInputSchema = z.strictObject({ token: inviteTokenSchema });
export const joinGroupInputSchema = z.strictObject({
  token: inviteTokenSchema,
  /** Wajib untuk undangan umum; opsional untuk tautan klaim (nama sudah dibuat admin). */
  displayName: displayNameSchema.optional(),
});

// ── Settle up & transfer ───────────────────────────────────────────────────────────────

export const settleUpInputSchema = z.strictObject({
  groupId: idSchema,
  clientRequestId: requestIdSchema,
  /** Versi summary yang dilihat admin saat pratinjau; bila berubah, settle up ditolak. */
  expectedSummaryVersion: z.int().min(0),
});

/** Bukti bayar opsional (aturan produk 2); bila ada, disimpan server di settlementProofs/{settlementId}. */
export const markSettlementPaidInputSchema = z.strictObject({
  groupId: idSchema,
  settlementId: idSchema,
  note: noteSchema.optional(),
  proof: proofImageSchema.optional(),
});

export const attachProofInputSchema = z.strictObject({ groupId: idSchema, settlementId: idSchema, proof: proofImageSchema });

/** Penerima menolak klaim "sudah transfer": alasan wajib agar yang berutang tahu apa yang salah. */
export const rejectSettlementInputSchema = z.strictObject({
  groupId: idSchema,
  settlementId: idSchema,
  note: textSchema(LIMITS.noteMax, "Alasan"),
});

export const reopenSettlementInputSchema = z.strictObject({
  groupId: idSchema,
  settlementId: idSchema,
  note: textSchema(LIMITS.noteMax, "Alasan"),
});

export const settlementOnlyInputSchema = z.strictObject({ groupId: idSchema, settlementId: idSchema });

// ── Perangkat (FCM) & struk ────────────────────────────────────────────────────────────

export const registerDeviceInputSchema = z.strictObject({
  deviceId: idSchema,
  token: z.string().min(10).max(4096),
});
export const unregisterDeviceInputSchema = z.strictObject({ deviceId: idSchema });

/** Foto struk dikirim langsung untuk dibaca AI lalu dibuang; tidak pernah disimpan. */
export const scanReceiptInputSchema = z.strictObject({ groupId: idSchema, image: scanImageSchema });

/**
 * Bentuk JSON yang DIMINTA dari model AI (structured output). Angka boleh desimal di sini
 * karena model kadang menulis "45000.0"; server membulatkan lalu memvalidasi ulang
 * dengan `scannedReceiptSchema` dan `checkReceipt`.
 */
export const aiReceiptSchema = z.object({
  isReceipt: z.boolean().describe("true bila gambar adalah struk/nota belanja yang terbaca"),
  merchant: z.string().nullable().describe("Nama toko atau restoran, null bila tidak terbaca"),
  date: z.string().nullable().describe("Tanggal transaksi format YYYY-MM-DD, null bila tidak terbaca"),
  currency: z.string().describe("Kode mata uang ISO 4217, biasanya IDR"),
  items: z
    .array(
      z.object({
        name: z.string().describe("Nama item persis seperti di struk"),
        quantity: z.number().describe("Jumlah/qty, 1 bila tidak tertulis"),
        total: z.number().describe("Harga baris item setelah dikali qty, dalam rupiah"),
      }),
    )
    .describe("Semua baris item belanja, tanpa baris pajak/service/diskon/total"),
  subtotal: z.number().describe("Subtotal sebelum pajak, service, dan diskon"),
  tax: z.number().describe("Pajak (PB1/PPN), 0 bila tidak ada"),
  service: z.number().describe("Service charge, 0 bila tidak ada"),
  discount: z.number().describe("Total diskon/promo sebagai angka positif, 0 bila tidak ada"),
  otherCharges: z.number().describe("Biaya lain (ongkir, biaya kemasan, pembulatan), 0 bila tidak ada"),
  total: z.number().describe("Total akhir yang dibayar"),
});

export const scannedReceiptSchema = z.object({
  merchant: z.string().nullable(),
  date: z.string().nullable(),
  items: z.array(z.object({ name: z.string(), quantity: z.int().min(1), total: rupiahSchema })),
  subtotal: rupiahSchema,
  tax: rupiahSchema,
  service: rupiahSchema,
  discount: rupiahSchema,
  otherCharges: rupiahSchema,
  total: rupiahSchema,
});

// ── Tipe hasil parse ───────────────────────────────────────────────────────────────────

export type AddTransactionInput = z.input<typeof addTransactionInputSchema>;
export type AddTransactionParsed = z.output<typeof addTransactionInputSchema>;
export type UpdateTransactionInput = z.input<typeof updateTransactionInputSchema>;
export type DeleteTransactionInput = z.input<typeof deleteTransactionInputSchema>;
export type CreateGroupInput = z.input<typeof createGroupInputSchema>;
export type UpdateGroupInput = z.input<typeof updateGroupInputSchema>;
export type AddMemberInput = z.input<typeof addMemberInputSchema>;
export type UpdateMemberInput = z.input<typeof updateMemberInputSchema>;
export type PaymentMethod = z.output<typeof paymentMethodSchema>;
export type CreateInviteInput = z.input<typeof createInviteInputSchema>;
export type RevokeInviteInput = z.input<typeof revokeInviteInputSchema>;
export type PreviewInviteInput = z.input<typeof previewInviteInputSchema>;
export type JoinGroupInput = z.input<typeof joinGroupInputSchema>;
export type SettleUpInput = z.input<typeof settleUpInputSchema>;
export type MarkSettlementPaidInput = z.input<typeof markSettlementPaidInputSchema>;
export type AttachProofInput = z.input<typeof attachProofInputSchema>;
export type ReopenSettlementInput = z.input<typeof reopenSettlementInputSchema>;
export type RejectSettlementInput = z.input<typeof rejectSettlementInputSchema>;
export type SettlementOnlyInput = z.input<typeof settlementOnlyInputSchema>;
export type GroupOnlyInput = z.input<typeof groupOnlyInputSchema>;
export type RegisterDeviceInput = z.input<typeof registerDeviceInputSchema>;
export type UnregisterDeviceInput = z.input<typeof unregisterDeviceInputSchema>;
export type MarkNotificationReadInput = z.input<typeof markNotificationReadInputSchema>;
export type ScanReceiptInput = z.input<typeof scanReceiptInputSchema>;
export type AiReceipt = z.output<typeof aiReceiptSchema>;
export type ScannedReceipt = z.output<typeof scannedReceiptSchema>;
