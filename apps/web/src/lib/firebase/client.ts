"use client";

/**
 * Inisialisasi Firebase di peramban (sekali, lazy).
 *
 *  - Firestore memakai cache lokal persisten (IndexedDB) + multi-tab, jadi data tetap tampil
 *    saat sinyal hilang dan listener langsung terisi dari cache saat halaman dibuka lagi.
 *  - Default: project Firebase sungguhan dari .env.local. NEXT_PUBLIC_USE_EMULATORS=true →
 *    semua layanan diarahkan ke Firebase Emulator Suite lokal (opsional, butuh Java).
 *  - App Check (reCAPTCHA Enterprise) aktif bila site key diisi; tokennya dikirim ke API (callable.ts).
 *  - Tanpa SDK Functions & Storage: penulisan lewat /api (ADR 0009), foto bukti di Firestore.
 */
import { getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { initializeAppCheck, ReCaptchaEnterpriseProvider, type AppCheck } from "firebase/app-check";
import { connectAuthEmulator, getAuth, type Auth } from "firebase/auth";
import {
  connectFirestoreEmulator,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from "firebase/firestore";
import { firebaseConfig, missingFirebaseConfig, useEmulators } from "./config";

export interface FirebaseClients {
  app: FirebaseApp;
  auth: Auth;
  db: Firestore;
  /** null bila App Check tidak dikonfigurasi (atau mode emulator). */
  appCheck: AppCheck | null;
}

let clients: FirebaseClients | null = null;

export function getFirebase(): FirebaseClients {
  if (clients) return clients;
  if (typeof window === "undefined") {
    throw new Error("Firebase klien hanya boleh dipakai di peramban (komponen \"use client\").");
  }

  const missing = missingFirebaseConfig();
  if (missing.length > 0) {
    throw new Error(
      `Firebase belum dikonfigurasi. Isi ${missing.join(", ")} di apps/web/.env.local ` +
        "(Firebase Console → Project settings → Your apps → Web app), lalu jalankan ulang `pnpm dev`. " +
        "Lihat docs/SETUP-MANUAL.md.",
    );
  }

  const app = getApps()[0] ?? initializeApp(firebaseConfig);

  const appCheckKey = process.env.NEXT_PUBLIC_RECAPTCHA_ENTERPRISE_SITE_KEY;
  let appCheck: AppCheck | null = null;
  if (appCheckKey && !useEmulators) {
    if (process.env.NEXT_PUBLIC_APPCHECK_DEBUG === "true") {
      // Token debug untuk pengembangan lokal; daftarkan di Firebase Console → App Check.
      (self as unknown as { FIREBASE_APPCHECK_DEBUG_TOKEN: boolean }).FIREBASE_APPCHECK_DEBUG_TOKEN = true;
    }
    appCheck = initializeAppCheck(app, {
      provider: new ReCaptchaEnterpriseProvider(appCheckKey),
      isTokenAutoRefreshEnabled: true,
    });
  }

  const auth = getAuth(app);
  const db = initializeFirestore(app, {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
  });

  if (useEmulators) {
    const host = process.env.NEXT_PUBLIC_EMULATOR_HOST ?? "127.0.0.1";
    connectAuthEmulator(auth, `http://${host}:9099`, { disableWarnings: true });
    connectFirestoreEmulator(db, host, 8080);
  }

  clients = { app, auth, db, appCheck };
  return clients;
}
