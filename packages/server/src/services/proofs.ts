/**
 * Menghapus foto bukti bayar setelah grup ditutup, supaya database (kuota gratis Firestore 1 GiB)
 * tidak penuh oleh foto yang sudah tidak dibutuhkan. Riwayat transaksi & transfer TIDAK dihapus.
 *
 * Alur: closeGroup menandai `proofsPurged: false` di transaksi yang sama dengan `status: closed`,
 * lalu memanggil purgeGroupProofs. Bila terputus di tengah (server mati, timeout), cron harian
 * memanggil purgeClosedGroupProofs sampai semua grup tertutup bersih (`proofsPurged: true`).
 * Aman diulang: setiap langkah hanya menghapus yang masih ada.
 *
 * Biaya per batch: ≤ batchSize baca (bukti, hanya nama dokumen) + ≤ batchSize baca (settlement)
 * + 2 × batchSize tulis. Bukti baru tidak bisa ditambahkan ke grup tertutup (attachSettlementProof).
 */
import { db } from "../lib/admin";
import { groupRef, settlementsCol } from "../lib/refs";

export async function purgeGroupProofs(groupId: string, batchSize = 200): Promise<number> {
  const proofs = groupRef(groupId).collection("settlementProofs");
  let deleted = 0;
  for (;;) {
    // select() tanpa field: hanya nama dokumen, byte foto tidak ikut diunduh.
    const page = await proofs.select().limit(batchSize).get();
    if (page.empty) break;
    // Hanya settlement yang masih ada yang di-reset, agar batch tidak gagal karena dokumen hilang.
    const settlements = await db().getAll(...page.docs.map((d) => settlementsCol(groupId).doc(d.id)), { fieldMask: ["hasProof"] });
    const batch = db().batch();
    for (const proof of page.docs) batch.delete(proof.ref);
    for (const settlement of settlements) if (settlement.exists) batch.update(settlement.ref, { hasProof: false });
    await batch.commit();
    deleted += page.size;
  }
  await groupRef(groupId).update({ proofsPurged: true });
  return deleted;
}

/** Dipanggil cron harian: lanjutkan penghapusan grup tertutup yang belum bersih. */
export async function purgeClosedGroupProofs(limit = 20): Promise<{ groups: number; proofs: number }> {
  const pending = await db()
    .collection("groups")
    .where("status", "==", "closed")
    .where("proofsPurged", "==", false)
    .select()
    .limit(limit)
    .get();
  let proofs = 0;
  for (const group of pending.docs) proofs += await purgeGroupProofs(group.id);
  return { groups: pending.size, proofs };
}
