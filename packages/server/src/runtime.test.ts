import { spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";

/**
 * Runtime fungsi Vercel (AWS Lambda) mematikan `require()` untuk modul ESM
 * (`--no-experimental-require-module`, Node 20/22/24), walau Node lokal menyalakannya.
 * Next mengeksternalkan firebase-admin, jadi Node me-`require` seluruh dependensinya saat
 * runtime. Satu dependensi yang ESM-only (mis. jose 6 lewat jwks-rsa 4) membuat SEMUA
 * endpoint /api crash saat modul dimuat, dan klien terus mengirim ulang (2026-10-29).
 */
const MODULES = ["app", "app-check", "auth", "firestore", "messaging"];

describe("firebase-admin bisa dimuat di runtime Vercel", () => {
  it.each(MODULES)("require('firebase-admin/%s') tanpa require(esm)", (name) => {
    const result = spawnSync(
      process.execPath,
      ["--no-experimental-require-module", "-e", `require("firebase-admin/${name}")`],
      { cwd: import.meta.dirname, encoding: "utf8" },
    );
    expect(result.stderr).not.toMatch(/ERR_REQUIRE_ESM/);
    expect(result.status).toBe(0);
  });
});
