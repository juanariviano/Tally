/**
 * Test security rules Firestore (CLAUDE.md §7). Dua pengguna, dua grup:
 *   alice → anggota grup A, bob → anggota grup B. Data disiapkan dengan rules dimatikan
 *   (seperti yang dilakukan server lewat Admin SDK).
 */
import { assertFails, assertSucceeds, type RulesTestEnvironment } from "@firebase/rules-unit-testing";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";
import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";
import { createTestEnv } from "./env";

let env: RulesTestEnvironment;

const SUBCOLLECTION_DOCS = [
  "members/m1",
  "transactions/t1",
  "transactions/t1/history/h1",
  "summary/balances",
  "rounds/r1",
  "settlements/s1",
  "reminders/x1",
];

async function seedGroup(groupId: string, uid: string) {
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, `groups/${groupId}`), {
      name: `Grup ${groupId}`,
      memberUids: [uid],
      adminUids: [uid],
      status: "open",
      pendingCount: 0,
      createdAt: new Date(),
    });
    for (const path of SUBCOLLECTION_DOCS) await setDoc(doc(db, `groups/${groupId}/${path}`), { ok: true });
    await setDoc(doc(db, `groups/${groupId}/invites/hash123`), { tokenHash: "hash123", revoked: false });
  });
}

beforeAll(async () => {
  env = await createTestEnv();
});

beforeEach(async () => {
  await env.clearFirestore();
  await seedGroup("gA", "alice");
  await seedGroup("gB", "bob");
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), "users/alice"), { name: "Alice", createdAt: new Date() });
    await setDoc(doc(ctx.firestore(), "users/alice/devices/d1"), { token: "fcm-token" });
    await setDoc(doc(ctx.firestore(), "users/alice/notifications/n1"), { title: "Pengingat" });
    await setDoc(doc(ctx.firestore(), "rateLimits/k1"), { count: 1 });
  });
});

it("hanya pemilik yang bisa membaca kotak masuk", async () => {
  const alice = env.authenticatedContext("alice").firestore();
  const bob = env.authenticatedContext("bob").firestore();
  const path = "users/alice/notifications/n1";
  await assertSucceeds(getDocs(collection(alice, "users/alice/notifications")));
  await assertFails(getDoc(doc(bob, path)));
  await assertFails(getDocs(collection(bob, "users/alice/notifications")));
  await assertFails(updateDoc(doc(alice, path), { readAt: serverTimestamp() }));
});

afterAll(async () => {
  await env.cleanup();
});

describe("baca data grup", () => {
  it("anggota bisa membaca grupnya sendiri di semua path", async () => {
    const db = env.authenticatedContext("alice").firestore();
    await assertSucceeds(getDoc(doc(db, "groups/gA")));
    for (const path of SUBCOLLECTION_DOCS) await assertSucceeds(getDoc(doc(db, `groups/gA/${path}`)));
    await assertSucceeds(getDocs(collection(db, "groups/gA/transactions")));
  });

  it("pengguna A tidak bisa membaca grup B di path mana pun", async () => {
    const db = env.authenticatedContext("alice").firestore();
    await assertFails(getDoc(doc(db, "groups/gB")));
    for (const path of SUBCOLLECTION_DOCS) await assertFails(getDoc(doc(db, `groups/gB/${path}`)));
    await assertFails(getDocs(collection(db, "groups/gB/transactions")));
    await assertFails(getDocs(collection(db, "groups/gB/members")));
  });

  it("pengguna yang belum login tidak bisa membaca grup apa pun", async () => {
    const db = env.unauthenticatedContext().firestore();
    await assertFails(getDoc(doc(db, "groups/gA")));
    await assertFails(getDoc(doc(db, "groups/gA/summary/balances")));
  });

  it("query 'grup saya' hanya boleh dengan filter memberUids milik sendiri", async () => {
    const db = env.authenticatedContext("alice").firestore();
    await assertSucceeds(getDocs(query(collection(db, "groups"), where("memberUids", "array-contains", "alice"))));
    await assertFails(getDocs(collection(db, "groups")));
    await assertFails(getDocs(query(collection(db, "groups"), where("memberUids", "array-contains", "bob"))));
  });

  it("klien tidak bisa membaca invites, bahkan admin grupnya", async () => {
    const db = env.authenticatedContext("alice").firestore();
    await assertFails(getDoc(doc(db, "groups/gA/invites/hash123")));
    await assertFails(getDocs(collection(db, "groups/gA/invites")));
  });
});

describe("tulis data grup", () => {
  it("klien tidak bisa menulis ke koleksi grup mana pun secara langsung, bahkan anggotanya", async () => {
    const db = env.authenticatedContext("alice").firestore();
    await assertFails(setDoc(doc(db, "groups/gBaru"), { name: "x", memberUids: ["alice"] }));
    await assertFails(updateDoc(doc(db, "groups/gA"), { name: "diubah" }));
    await assertFails(updateDoc(doc(db, "groups/gA"), { status: "closed" }));
    await assertFails(deleteDoc(doc(db, "groups/gA")));
    for (const path of SUBCOLLECTION_DOCS) {
      await assertFails(setDoc(doc(db, `groups/gA/${path}`), { ok: false }));
      await assertFails(deleteDoc(doc(db, `groups/gA/${path}`)));
    }
    await assertFails(setDoc(doc(db, "groups/gA/transactions/baru"), { total: 1 }));
    await assertFails(setDoc(doc(db, "groups/gA/invites/hashBaru"), { revoked: false }));
  });
});

describe("users/{uid}", () => {
  it("hanya pemilik yang bisa membaca profilnya", async () => {
    await assertSucceeds(getDoc(doc(env.authenticatedContext("alice").firestore(), "users/alice")));
    await assertFails(getDoc(doc(env.authenticatedContext("bob").firestore(), "users/alice")));
  });

  it("klien hanya boleh mengubah field name miliknya sendiri, dengan batas panjang", async () => {
    const db = env.authenticatedContext("alice").firestore();
    await assertSucceeds(updateDoc(doc(db, "users/alice"), { name: "Alice Baru" }));
    await assertFails(updateDoc(doc(db, "users/alice"), { name: "x".repeat(41) }));
    await assertFails(updateDoc(doc(db, "users/alice"), { name: "" }));
    await assertFails(updateDoc(doc(db, "users/alice"), { role: "admin" }));
    await assertFails(deleteDoc(doc(db, "users/alice")));
    await assertFails(updateDoc(doc(env.authenticatedContext("bob").firestore(), "users/alice"), { name: "Bob" }));
  });

  it("membuat profil sendiri hanya dengan name + createdAt waktu server", async () => {
    const db = env.authenticatedContext("carol").firestore();
    await assertFails(setDoc(doc(db, "users/carol"), { name: "Carol", createdAt: serverTimestamp(), admin: true }));
    await assertFails(setDoc(doc(db, "users/carol"), { name: "Carol", createdAt: new Date(2000, 0, 1) }));
    await assertSucceeds(setDoc(doc(db, "users/carol"), { name: "Carol", createdAt: serverTimestamp() }));
    await assertFails(setDoc(doc(env.authenticatedContext("carol").firestore(), "users/dave"), { name: "Dave", createdAt: serverTimestamp() }));
  });

  it("token perangkat (devices) dan koleksi server tidak bisa diakses klien", async () => {
    const db = env.authenticatedContext("alice").firestore();
    await assertFails(getDoc(doc(db, "users/alice/devices/d1")));
    await assertFails(setDoc(doc(db, "users/alice/devices/d2"), { token: "palsu" }));
    await assertFails(getDoc(doc(db, "rateLimits/k1")));
    await assertFails(setDoc(doc(db, "rateLimits/k2"), { count: 0 }));
    await assertFails(setDoc(doc(db, "mail/m1"), { to: "a@b.c" }));
  });
});

describe("bukti bayar (settlementProofs, pengganti storage.rules)", () => {
  // Grup P: alice & dina admin; transfer s1 dari budi ke carol; erik anggota biasa.
  beforeEach(async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, "groups/gP"), {
        memberUids: ["alice", "budi", "carol", "dina", "erik"],
        adminUids: ["alice", "dina"],
        status: "open",
      });
      await setDoc(doc(db, "groups/gP/settlements/s1"), { fromUid: "budi", toUid: "carol", status: "paid", hasProof: true });
      await setDoc(doc(db, "groups/gP/settlementProofs/s1"), { mimeType: "image/jpeg", size: 3 });
      await setDoc(doc(db, "groups/gP/settlementProofs/tanpa-transfer"), { mimeType: "image/jpeg", size: 3 });
    });
  });

  it("pembayar, penerima, dan admin bisa membuka bukti bayar", async () => {
    for (const uid of ["budi", "carol", "alice", "dina"]) {
      await assertSucceeds(getDoc(doc(env.authenticatedContext(uid).firestore(), "groups/gP/settlementProofs/s1")));
    }
  });

  it("anggota yang bukan pihak transfer, orang luar, dan tamu tanpa login tidak bisa membukanya", async () => {
    await assertFails(getDoc(doc(env.authenticatedContext("erik").firestore(), "groups/gP/settlementProofs/s1")));
    await assertFails(getDoc(doc(env.authenticatedContext("bob").firestore(), "groups/gP/settlementProofs/s1")));
    await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), "groups/gP/settlementProofs/s1")));
  });

  it("daftar semua bukti di grup tidak bisa di-query, bahkan oleh admin", async () => {
    await assertFails(getDocs(collection(env.authenticatedContext("alice").firestore(), "groups/gP/settlementProofs")));
  });

  it("bukti tanpa dokumen transfer yang cocok tidak bisa dibuka siapa pun", async () => {
    await assertFails(getDoc(doc(env.authenticatedContext("alice").firestore(), "groups/gP/settlementProofs/tanpa-transfer")));
  });

  it("bukti yang menunggu pembersihan setelah grup dihapus tidak bisa dibuka pihak transfer", async () => {
    await env.withSecurityRulesDisabled((ctx) => deleteDoc(doc(ctx.firestore(), "groups/gP")));
    for (const uid of ["budi", "carol", "alice"]) {
      await assertFails(getDoc(doc(env.authenticatedContext(uid).firestore(), "groups/gP/settlementProofs/s1")));
    }
  });

  it("klien tidak bisa menulis atau menghapus bukti, termasuk pihak transfer (hanya server)", async () => {
    const budi = env.authenticatedContext("budi").firestore();
    await assertFails(setDoc(doc(budi, "groups/gP/settlementProofs/s1"), { mimeType: "image/jpeg", size: 1 }));
    await assertFails(setDoc(doc(budi, "groups/gP/settlementProofs/s2"), { mimeType: "image/jpeg", size: 1 }));
    await assertFails(deleteDoc(doc(env.authenticatedContext("carol").firestore(), "groups/gP/settlementProofs/s1")));
  });
});
