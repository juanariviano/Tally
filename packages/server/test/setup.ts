import { beforeEach } from "vitest";

const host = process.env.FIRESTORE_EMULATOR_HOST;
if (!host) {
  throw new Error(
    "FIRESTORE_EMULATOR_HOST tidak ada. Jalankan test ini lewat emulator: `pnpm test:emulator` dari root repo.",
  );
}
const projectId = process.env.GCLOUD_PROJECT ?? "demo-tally";

// Setiap test mulai dari database kosong.
beforeEach(async () => {
  const response = await fetch(
    `http://${host}/emulator/v1/projects/${projectId}/databases/(default)/documents`,
    { method: "DELETE" },
  );
  if (!response.ok) throw new Error(`Gagal mengosongkan emulator Firestore: ${response.status}`);
});
