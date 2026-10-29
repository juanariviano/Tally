import { defineConfig, devices } from "@playwright/test";

/**
 * Test e2e berjalan melawan EMULATOR (bukan project sungguhan) + data contoh + server dev:
 *   pnpm emulators      (terminal 1, butuh Java 21)
 *   pnpm seed           (terminal 2, sekali)
 *   pnpm dev:emulator   (terminal 3)
 *   pnpm test:e2e       (terminal 4)
 * Lokal memakai Google Chrome yang terpasang; di CI jalankan `npx playwright install chromium`.
 */
export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000",
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "ponsel",
      use: { ...devices["Pixel 7"], channel: process.env.CI ? undefined : "chrome" },
    },
  ],
});
