import { defineConfig } from "vitest/config";

/**
 * Unit test server yang TIDAK butuh emulator (adapter HTTP, gambar, pembaca struk dengan
 * `fetch` palsu). Letaknya di samping kodenya (`src/**\/*.test.ts`), ikut `pnpm test` di root.
 * Test integrasi yang butuh emulator ada di `test/` (vitest.config.mts).
 */
export default defineConfig({
  test: {
    include: ["src/**/*.test.ts"],
  },
});
