import { afterEach, describe, expect, it, vi } from "vitest";
import { resetEnvForTests } from "./config";
import { handleApiRequest } from "./index";

afterEach(() => {
  vi.unstubAllEnvs();
  resetEnvForTests();
});

describe("handleApiRequest: konfigurasi server", () => {
  it("tanpa kunci service account (dan bukan emulator) → 500 'belum dikonfigurasi', dicatat di log, bukan 401/503", async () => {
    vi.stubEnv("FIREBASE_SERVICE_ACCOUNT_BASE64", "");
    vi.stubEnv("FIRESTORE_EMULATOR_HOST", "");
    resetEnvForTests();
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);

    const response = await handleApiRequest(
      "createGroup",
      new Request("https://tally.test/api/createGroup", { method: "POST", headers: { authorization: "Bearer x" }, body: "{}" }),
    );

    expect(response.status).toBe(500);
    const body = (await response.json()) as { error: { code: string; message: string } };
    expect(body.error).toMatchObject({ code: "internal", message: expect.stringContaining("belum dikonfigurasi") });
    expect(log.mock.calls.flat().join(" ")).toContain("FIREBASE_SERVICE_ACCOUNT_BASE64");
  });
});
