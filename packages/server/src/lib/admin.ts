/**
 * Inisialisasi Firebase Admin SDK sekali (lazy).
 *
 *  - Produksi (Vercel): kredensial dari FIREBASE_SERVICE_ACCOUNT_BASE64. Admin SDK melewati
 *    security rules, jadi kunci ini setara akses admin penuh: hanya di env server, tidak pernah
 *    di repo atau di variabel NEXT_PUBLIC_*.
 *  - Emulator (test, seed, `pnpm dev:emulator`): tanpa kredensial; SDK membaca
 *    FIRESTORE_EMULATOR_HOST dan FIREBASE_AUTH_EMULATOR_HOST.
 */
import { cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getAppCheck } from "firebase-admin/app-check";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { getMessaging } from "firebase-admin/messaging";
import { env } from "../config";

interface ServiceAccountJson {
  project_id: string;
  client_email: string;
  private_key: string;
}

function app(): App {
  const existing = getApps()[0];
  if (existing) return existing;

  // Emulator menang atas kunci sungguhan: `pnpm dev:emulator`/test tidak boleh menyentuh project asli,
  // walau .env.local berisi FIREBASE_SERVICE_ACCOUNT_BASE64 (project ID-nya juga harus demo-tally).
  if (process.env.FIRESTORE_EMULATOR_HOST) {
    return initializeApp({ projectId: process.env.GCLOUD_PROJECT ?? "demo-tally" });
  }
  const encoded = env().FIREBASE_SERVICE_ACCOUNT_BASE64;
  if (encoded) {
    const account = JSON.parse(Buffer.from(encoded, "base64").toString("utf8")) as ServiceAccountJson;
    return initializeApp({
      credential: cert({ projectId: account.project_id, clientEmail: account.client_email, privateKey: account.private_key }),
      projectId: account.project_id,
    });
  }
  throw new Error(
    "FIREBASE_SERVICE_ACCOUNT_BASE64 belum diisi. Lihat docs/SETUP-MANUAL.md (service account), " +
      "atau jalankan dengan emulator (`pnpm dev:emulator`).",
  );
}

export const db = () => getFirestore(app());
export const adminAuth = () => getAuth(app());
export const messaging = () => getMessaging(app());
export const appCheck = () => getAppCheck(app());
