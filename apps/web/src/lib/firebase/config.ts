/**
 * Konfigurasi web Firebase. Default: project Firebase sungguhan (cloud Google), diisi di
 * apps/web/.env.local (lihat .env.example). Nilai-nilai ini BUKAN rahasia (ikut terkirim ke
 * peramban); keamanan dijaga security rules, App Check, dan pemeriksaan di Cloud Functions.
 *
 * Opsional: NEXT_PUBLIC_USE_EMULATORS=true → semua layanan diarahkan ke Firebase Emulator Suite
 * lokal (dipakai `pnpm dev:emulator` dan test e2e; butuh Java).
 */
export const useEmulators = process.env.NEXT_PUBLIC_USE_EMULATORS === "true";

const DEMO_PROJECT = "demo-tally";

// Ditulis satu per satu (bukan process.env[nama]) agar Next bisa menyisipkannya saat build.
const cloudConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

export const firebaseConfig = useEmulators
  ? {
      apiKey: "demo-api-key",
      authDomain: `${DEMO_PROJECT}.firebaseapp.com`,
      projectId: DEMO_PROJECT,
      storageBucket: `${DEMO_PROJECT}.appspot.com`,
      messagingSenderId: "000000000000",
      appId: "1:000000000000:web:demo",
    }
  : cloudConfig;

/** Nama variabel yang belum diisi (kosong = konfigurasi lengkap). */
export function missingFirebaseConfig(): string[] {
  if (useEmulators) return [];
  const names: Record<keyof typeof cloudConfig, string> = {
    apiKey: "NEXT_PUBLIC_FIREBASE_API_KEY",
    authDomain: "NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN",
    projectId: "NEXT_PUBLIC_FIREBASE_PROJECT_ID",
    storageBucket: "NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET",
    messagingSenderId: "NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID",
    appId: "NEXT_PUBLIC_FIREBASE_APP_ID",
  };
  return (Object.keys(names) as (keyof typeof cloudConfig)[]).filter((key) => !cloudConfig[key]).map((key) => names[key]);
}

/** Kunci VAPID web push (Firebase Console → Cloud Messaging → Web Push certificates). */
export const vapidKey = process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY;
