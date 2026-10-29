import { defineConfig } from "vitest/config";

/**
 * Test integrasi server berjalan melawan Firebase Emulator (Auth + Firestore), memanggil
 * handler API langsung dengan permintaan palsu (identitas hanya lewat `auth`).
 * Jalankan dari root: `pnpm test:emulator` (memakai `firebase emulators:exec`).
 */
export default defineConfig({
  test: {
    include: ["test/**/*.test.ts"],
    setupFiles: ["test/setup.ts"],
    // Semua file test memakai satu emulator yang sama → jalankan berurutan.
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});
