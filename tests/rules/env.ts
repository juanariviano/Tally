import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { initializeTestEnvironment, type RulesTestEnvironment } from "@firebase/rules-unit-testing";

const root = fileURLToPath(new URL("../../", import.meta.url));

function hostPort(variable: string, fallback: string) {
  const value = process.env[variable] ?? fallback;
  const [host, port] = value.split(":");
  return { host: host!, port: Number(port) };
}

/** Lingkungan test memakai file rules terbaru dari root repo (bukan versi yang sudah dideploy). */
export async function createTestEnv(): Promise<RulesTestEnvironment> {
  return initializeTestEnvironment({
    projectId: process.env.GCLOUD_PROJECT ?? "demo-tally",
    firestore: {
      ...hostPort("FIRESTORE_EMULATOR_HOST", "127.0.0.1:8080"),
      rules: readFileSync(`${root}firestore.rules`, "utf8"),
    },
  });
}
