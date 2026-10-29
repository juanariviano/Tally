/** Batas-batas produk. Satu tempat agar klien, Functions, dan test memakai angka yang sama. */
export const LIMITS = {
  maxMembers: 50,
  maxPayers: 50,
  maxItems: 100,
  maxFriendNamesOnCreate: 20,
  displayNameMax: 40,
  groupNameMax: 60,
  titleMax: 80,
  noteMax: 280,
  maxPaymentMethods: 3,
  inviteMaxDays: 30,
  inviteDefaultDays: 7,
  maxReminderIntervalDays: 14,
  defaultReminderIntervalDays: 2,
  /**
   * Foto dikirim langsung di body permintaan sebagai base64 (tanpa Cloud Storage, ADR 0009).
   * Struk: 3 MB → ±4 MB base64, di bawah batas body 4,5 MB fungsi Vercel. Hanya dibaca AI, tidak disimpan.
   */
  maxScanBytes: 3 * 1024 * 1024,
  /** Bukti bayar disimpan di dokumen Firestore (batas 1 MiB per dokumen), jadi dibatasi 700 KB. */
  maxProofBytes: 700 * 1024,
} as const;

export const TRANSACTION_CATEGORIES = [
  { id: "makan", label: "Makan & minum" },
  { id: "transport", label: "Transportasi" },
  { id: "penginapan", label: "Penginapan" },
  { id: "belanja", label: "Belanja" },
  { id: "hiburan", label: "Hiburan" },
  { id: "tagihan", label: "Tagihan & sewa" },
  { id: "lainnya", label: "Lainnya" },
] as const;

export type TransactionCategory = (typeof TRANSACTION_CATEGORIES)[number]["id"];

export const CATEGORY_IDS = TRANSACTION_CATEGORIES.map((c) => c.id) as [
  TransactionCategory,
  ...TransactionCategory[],
];

/** Bank dan e-wallet lokal yang paling umum (pengguna tetap boleh mengetik nama lain). */
export const PAYMENT_PROVIDERS = {
  bank: ["BCA", "BRI", "BNI", "Mandiri", "BSI", "CIMB Niaga", "Permata", "Bank Jago", "SeaBank", "blu by BCA Digital", "Jenius"],
  ewallet: ["GoPay", "OVO", "DANA", "ShopeePay", "LinkAja"],
} as const;

export const SPLIT_MODE_LABELS = {
  equal: "Bagi rata",
  self: "Bayar sendiri",
  specific: "Ke orang tertentu",
  exact: "Nominal per orang",
  itemized: "Rincian struk",
} as const;
