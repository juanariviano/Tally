/**
 * Membundel skrip data contoh (khusus emulator) menjadi satu file CommonJS, karena Node tidak
 * bisa langsung menjalankan TypeScript dari paket workspace (@tally/core) tanpa bundler.
 *   node build-seed.mjs → lib/seed.cjs
 */
import * as esbuild from "esbuild";

await esbuild.build({
  entryPoints: ["scripts/seed.ts"],
  outfile: "lib/seed.cjs",
  bundle: true,
  platform: "node",
  target: "node22",
  format: "cjs",
  external: ["firebase-admin", "firebase-admin/*"],
  logLevel: "info",
});
