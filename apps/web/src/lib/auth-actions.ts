"use client";

/**
 * Aksi autentikasi. Prinsip penting untuk tamu (Anonymous Auth): bila pengguna sedang
 * masuk sebagai tamu, akun Google/email DIHUBUNGKAN (link) ke akun tamu itu — uid tetap
 * sama, jadi keanggotaan grupnya tidak hilang (CLAUDE.md §7).
 */
import {
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  GoogleAuthProvider,
  linkWithCredential,
  linkWithPopup,
  signInAnonymously,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from "firebase/auth";
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from "firebase/firestore";
import { LIMITS } from "@tally/core";
import { getFirebase } from "./firebase/client";
import { outbox } from "./outbox";
import { setTrustedDevice } from "./trusted-device";

function googleProvider() {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  return provider;
}

/**
 * Profil users/{uid}: satu-satunya dokumen yang boleh ditulis klien langsung
 * (rules: hanya field `name`, maks 40 karakter, createdAt = waktu server).
 */
export async function ensureUserProfile(user: User, name?: string | null) {
  const { db } = getFirebase();
  const ref = doc(db, "users", user.uid);
  const display = (name ?? user.displayName ?? user.email?.split("@")[0] ?? "Teman").trim().slice(0, LIMITS.displayNameMax) || "Teman";
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) await setDoc(ref, { name: display, createdAt: serverTimestamp() });
  } catch {
    // Tidak kritis: server membuat profil saat grup pertama dibuat / bergabung.
  }
}

export async function updateUserName(name: string) {
  const { auth, db } = getFirebase();
  const user = auth.currentUser;
  if (!user) return;
  const clean = name.trim().slice(0, LIMITS.displayNameMax);
  await updateProfile(user, { displayName: clean });
  const ref = doc(db, "users", user.uid);
  const snap = await getDoc(ref);
  if (snap.exists()) await updateDoc(ref, { name: clean });
  else await setDoc(ref, { name: clean, createdAt: serverTimestamp() });
}

/** Masuk/hubungkan dengan Google. Mengembalikan "linked" bila akun tamu dihubungkan. */
export async function continueWithGoogle(): Promise<"signed-in" | "linked"> {
  const { auth } = getFirebase();
  const current = auth.currentUser;
  if (current?.isAnonymous) {
    const result = await linkWithPopup(current, googleProvider());
    await ensureUserProfile(result.user);
    return "linked";
  }
  const result = await signInWithPopup(auth, googleProvider());
  await ensureUserProfile(result.user);
  return "signed-in";
}

export async function signInWithEmail(email: string, password: string) {
  const { auth } = getFirebase();
  await signInWithEmailAndPassword(auth, email, password);
}

/** Daftar email. Bila sedang tamu → link ke akun tamu (uid & grup tetap). */
export async function registerWithEmail(name: string, email: string, password: string): Promise<"created" | "linked"> {
  const { auth } = getFirebase();
  const current = auth.currentUser;
  let user: User;
  let outcome: "created" | "linked";
  if (current?.isAnonymous) {
    user = (await linkWithCredential(current, EmailAuthProvider.credential(email, password))).user;
    outcome = "linked";
  } else {
    user = (await createUserWithEmailAndPassword(auth, email, password)).user;
    outcome = "created";
  }
  await updateProfile(user, { displayName: name.trim().slice(0, LIMITS.displayNameMax) });
  await ensureUserProfile(user, name);
  return outcome;
}

/** Tamu dari tautan undangan: cukup isi nama, tanpa daftar akun (aturan produk 4). */
export async function signInAsGuest(name: string) {
  const { auth } = getFirebase();
  const credential = await signInAnonymously(auth);
  await updateProfile(credential.user, { displayName: name.trim().slice(0, LIMITS.displayNameMax) });
  return credential.user;
}

export async function logOut() {
  const { auth } = getFirebase();
  const uid = auth.currentUser?.uid;
  await import("./messaging").then(({ disablePush }) => disablePush()).catch(() => {});
  await signOut(auth);
  if (uid) outbox.removeForUser(uid);
  try {
    setTrustedDevice(false);
  } catch {
    // Mode privat dapat memblokir localStorage.
  }
}
