import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["src/**/*.test.ts"],
    // Property test menjalankan ribuan kasus acak; beri waktu lebih.
    testTimeout: 30_000,
  },
});
