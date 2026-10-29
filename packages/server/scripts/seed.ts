/**
 * Data contoh untuk EMULATOR (bukan produksi). Jalankan saat emulator hidup:
 *   pnpm emulators        (terminal 1)
 *   pnpm seed             (terminal 2)
 *
 * Membuat akun email (kata sandi: tally123): juan@contoh.id, budi@contoh.id, citra@contoh.id,
 * grup "Liburan Bali 2026" (dengan satu putaran settle up) dan "Kos Melati".
 * Data dibuat lewat services yang sama dengan Cloud Functions, jadi semua invarian berlaku.
 */
process.env.GCLOUD_PROJECT ??= "demo-tally";
process.env.FIRESTORE_EMULATOR_HOST ??= "127.0.0.1:8080";
process.env.FIREBASE_AUTH_EMULATOR_HOST ??= "127.0.0.1:9099";

import { randomUUID } from "node:crypto";
import type { z } from "zod";
import type { SplitSpec, addTransactionInputSchema } from "@tally/core";
import { adminAuth } from "../src/lib/admin";
import { membersCol, summaryRef } from "../src/lib/refs";
import type { Actor } from "../src/policies";
import { createGroup } from "../src/services/groups";
import { addMember, updateMember } from "../src/services/members";
import { createInvite, joinGroup } from "../src/services/invites";
import { addTransaction } from "../src/services/transactions";
import { markSettlementPaid, settleUp } from "../src/services/settlements";
import { settlementsCol } from "../src/lib/refs";

if (!process.env.GCLOUD_PROJECT.startsWith("demo-")) {
  throw new Error("Seed hanya boleh dijalankan ke project demo (emulator).");
}

const PASSWORD = "tally123";
const people = [
  { uid: "juan", name: "Juan" },
  { uid: "budi", name: "Budi" },
  { uid: "citra", name: "Citra" },
] as const;
const actor = (uid: string): Actor => ({ uid, isAnonymous: false, email: `${uid}@contoh.id` });

async function ensureUsers() {
  for (const p of people) {
    await adminAuth()
      .deleteUser(p.uid)
      .catch(() => undefined);
    await adminAuth().createUser({ uid: p.uid, email: `${p.uid}@contoh.id`, password: PASSWORD, displayName: p.name });
  }
}

async function ids(groupId: string): Promise<Record<string, string>> {
  const snap = await membersCol(groupId).get();
  return Object.fromEntries(snap.docs.map((d) => [d.get("displayName") as string, d.id]));
}

type TxInput = z.output<typeof addTransactionInputSchema>;

async function tx(
  uid: string,
  groupId: string,
  title: string,
  total: number,
  payer: string,
  split: SplitSpec,
  extra: Partial<TxInput> = {},
) {
  await addTransaction(actor(uid), {
    groupId,
    clientRequestId: randomUUID(),
    title,
    total,
    payers: [{ memberId: payer, amount: total }],
    split,
    category: "lainnya",
    ...extra,
  });
}

async function seedBali() {
  const { groupId } = await createGroup(actor("juan"), {
    clientRequestId: randomUUID(),
    name: "Liburan Bali 2026",
    displayName: "Juan",
    friendNames: ["Dewi"],
  });
  for (const p of people.slice(1)) {
    const invite = await createInvite(actor("juan"), { groupId, expiresInDays: 7, memberId: null });
    await joinGroup(actor(p.uid), { token: invite.token, displayName: p.name });
  }
  const m = await ids(groupId);
  const all = [m.Juan!, m.Budi!, m.Citra!, m.Dewi!];

  await updateMember(actor("juan"), {
    groupId,
    memberId: m.Juan!,
    paymentMethods: [
      { kind: "bank", provider: "BCA", accountNumber: "8730 123 456", accountName: "Juan Ariviano" },
      { kind: "ewallet", provider: "GoPay", accountNumber: "0812 3456 7890", accountName: "Juan" },
    ],
  });
  await updateMember(actor("budi"), {
    groupId,
    memberId: m.Budi!,
    paymentMethods: [{ kind: "ewallet", provider: "DANA", accountNumber: "0813 9988 7766", accountName: "Budi Santoso" }],
  });

  // Putaran 1
  await tx("juan", groupId, "Sewa vila Canggu 3 malam", 4_500_000, m.Juan!, { mode: "equal", memberIds: all }, {
    category: "penginapan",
    occurredAt: "2026-10-12",
  });
  await tx("budi", groupId, "Makan malam Jimbaran", 1_155_000, m.Budi!, {
    mode: "itemized",
    items: [
      { name: "Ikan bakar 1 kg", price: 420_000, memberIds: all },
      { name: "Udang bakar", price: 260_000, memberIds: [m.Budi!, m.Citra!] },
      { name: "Kelapa muda", price: 120_000, memberIds: all },
      { name: "Cumi goreng tepung", price: 200_000, memberIds: [m.Juan!, m.Dewi!] },
    ],
  }, { category: "makan", occurredAt: "2026-10-12", note: "Sudah termasuk PB1 10% dan service 5%" });
  await tx("citra", groupId, "Tiket Waterbom", 1_200_000, m.Citra!, {
    mode: "exact",
    amounts: [
      { memberId: m.Juan!, amount: 300_000 },
      { memberId: m.Budi!, amount: 300_000 },
      { memberId: m.Citra!, amount: 300_000 },
      { memberId: m.Dewi!, amount: 300_000 },
    ],
  }, { category: "hiburan", occurredAt: "2026-10-13" });
  await tx("budi", groupId, "Bensin & parkir", 350_000, m.Budi!, { mode: "equal", memberIds: [m.Juan!, m.Budi!, m.Citra!] }, {
    category: "transport",
    occurredAt: "2026-10-13",
  });

  const summary = (await summaryRef(groupId).get()).data()!;
  await settleUp(actor("juan"), { groupId, clientRequestId: randomUUID(), expectedSummaryVersion: summary.version as number });
  // Contoh alur konfirmasi (aturan produk 2): Citra mengklaim sudah transfer; penerimanya tinggal
  // menekan Konfirmasi atau Tolak di halaman Settle up.
  const citraTransfer = (await settlementsCol(groupId).where("fromMember", "==", m.Citra!).limit(1).get()).docs[0];
  if (citraTransfer) {
    await markSettlementPaid(actor("citra"), { groupId, settlementId: citraTransfer.id, note: "Sudah transfer via BCA" });
  }

  // Putaran berjalan
  await tx("juan", groupId, "Oleh-oleh Krisna", 250_000, m.Juan!, { mode: "self" }, { category: "belanja", occurredAt: "2026-10-14" });
  await tx("citra", groupId, "Grab ke bandara", 180_000, m.Citra!, { mode: "equal", memberIds: all }, {
    category: "transport",
    occurredAt: "2026-10-15",
  });
  await tx("juan", groupId, "Sarapan bubur ayam", 96_000, m.Juan!, { mode: "equal", memberIds: [m.Juan!, m.Budi!, m.Citra!] }, {
    category: "makan",
    occurredAt: "2026-10-15",
  });
  await tx("budi", groupId, "Kopi Kintamani", 135_000, m.Budi!, { mode: "specific", memberId: m.Dewi! }, {
    category: "makan",
    occurredAt: "2026-10-15",
  });
  return groupId;
}

async function seedKos() {
  const { groupId } = await createGroup(actor("juan"), {
    clientRequestId: randomUUID(),
    name: "Kos Melati",
    displayName: "Juan",
    friendNames: [],
  });
  const invite = await createInvite(actor("juan"), { groupId, expiresInDays: 7, memberId: null });
  await joinGroup(actor("budi"), { token: invite.token, displayName: "Budi" });
  await addMember(actor("juan"), { groupId, displayName: "Rani" });
  const m = await ids(groupId);
  const all = [m.Juan!, m.Budi!, m.Rani!];
  await tx("juan", groupId, "Token listrik Oktober", 500_000, m.Juan!, { mode: "equal", memberIds: all }, { category: "tagihan" });
  await tx("budi", groupId, "Galon & gas", 112_000, m.Budi!, { mode: "equal", memberIds: all }, { category: "tagihan" });
  await tx("juan", groupId, "WiFi IndiHome", 385_000, m.Juan!, { mode: "equal", memberIds: all }, { category: "tagihan" });
  return groupId;
}

async function main() {
  await ensureUsers();
  const bali = await seedBali();
  const kos = await seedKos();
  console.log("Seed selesai.");
  console.log(`  Masuk dengan email juan@contoh.id / ${PASSWORD}`);
  console.log(`  Grup: /groups/${bali}  dan  /groups/${kos}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
