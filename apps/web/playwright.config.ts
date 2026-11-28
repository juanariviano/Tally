import { defineConfig, devices } from "@playwright/test";

/**
 * Test e2e berjalan melawan EMULATOR (bukan project sungguhan) + data contoh + server dev:
 *   pnpm emulators      (terminal 1, butuh Java 21)
 *   pnpm seed           (terminal 2, sekali)
 *   pnpm dev:emulator   (terminal 3)
 *   pnpm test:e2e       (terminal 4)
 * Lokal memakai Google Chrome untuk proyek ponsel. Pasang Firefox dan WebKit dengan
 * `pnpm --filter @tally/web exec playwright install firefox webkit`.
 */
const baseURL = process.env.E2E_BASE_URL ?? (process.env.CI ? "http://127.0.0.1:3000" : "http://localhost:3000");

export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL,
    trace: "retain-on-failure",
  },
  webServer: process.env.CI && !process.env.E2E_BASE_URL
    ? { command: "pnpm start --hostname 127.0.0.1", url: baseURL }
    : undefined,
  projects: [
    {
      name: "ponsel",
      use: { ...devices["Pixel 7"], channel: process.env.CI ? undefined : "chrome" },
    },
    {
      name: "firefox",
      testMatch: "**/web-platform.spec.ts",
      use: devices["Desktop Firefox"],
    },
    {
      name: "webkit-iphone",
      testMatch: "**/web-platform.spec.ts",
      use: devices["iPhone 13"],
    },
  ],
});
