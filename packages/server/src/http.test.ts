import type { DecodedIdToken } from "firebase-admin/auth";
import { describe, expect, it, vi } from "vitest";
import { createApiHandler, createCronHandler, isCronAuthorized, type ApiDeps, type ApiRequest } from "./http";
import { ApiError } from "./lib/errors";

const TOKEN = { uid: "alice", email: "alice@contoh.id", firebase: { sign_in_provider: "google.com" } } as unknown as DecodedIdToken;

function setup(overrides: Partial<ApiDeps> = {}) {
  const echo = vi.fn(async (request: ApiRequest) => ({ uid: request.auth?.uid ?? null, data: request.data, ip: request.ip }));
  const deps: ApiDeps = {
    handlers: {
      echo,
      denied: async () => {
        throw new ApiError("permission-denied", "Hanya admin grup yang bisa melakukan ini.", { reason: "x" });
      },
      crash: async () => {
        throw new Error("rahasia internal: koneksi db gagal");
      },
    },
    verifyIdToken: vi.fn(async (token: string) => {
      if (token !== "token-valid") throw new Error("token palsu");
      return TOKEN;
    }),
    verifyAppCheckToken: vi.fn(async (token: string) => {
      if (token !== "appcheck-valid") throw new Error("app check palsu");
    }),
    enforceAppCheck: false,
    ...overrides,
  };
  return { handle: createApiHandler(deps), deps, echo };
}

function post(body: unknown, headers: Record<string, string> = {}) {
  return new Request("https://tally.test/api/x", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

async function read(response: Response) {
  return { status: response.status, body: (await response.json()) as Record<string, unknown> };
}

describe("createApiHandler: identitas (pengganti request.auth)", () => {
  it("token ID valid → handler menerima uid dari token yang sudah diverifikasi", async () => {
    const { handle } = setup();
    const res = await read(await handle("echo", post({ a: 1 }, { authorization: "Bearer token-valid" })));
    expect(res).toEqual({ status: 200, body: { result: { uid: "alice", data: { a: 1 }, ip: "unknown" } } });
  });

  it("uid di body diabaikan; identitas hanya dari token", async () => {
    const { handle } = setup();
    const res = await read(await handle("echo", post({ uid: "mallory" }, { authorization: "Bearer token-valid" })));
    expect(res.body.result).toMatchObject({ uid: "alice" });
  });

  it("tanpa header Authorization → handler tetap dipanggil dengan auth null (handler yang memutuskan)", async () => {
    const { handle } = setup();
    const res = await read(await handle("echo", post({})));
    expect(res.body.result).toMatchObject({ uid: null });
  });

  it("token tidak valid atau format header salah → 401, handler TIDAK dipanggil", async () => {
    const { handle, echo } = setup();
    for (const authorization of ["Bearer token-palsu", "token-valid", "Basic abc"]) {
      const res = await read(await handle("echo", post({}, { authorization })));
      expect(res.status).toBe(401);
      expect(res.body.error).toMatchObject({ code: "unauthenticated" });
    }
    expect(echo).not.toHaveBeenCalled();
  });
});

describe("createApiHandler: App Check", () => {
  it("tidak dipaksa: tanpa token atau token salah tetap jalan", async () => {
    const { handle } = setup();
    expect((await handle("echo", post({}))).status).toBe(200);
    expect((await handle("echo", post({}, { "x-firebase-appcheck": "salah" }))).status).toBe(200);
  });

  it("dipaksa: tanpa token atau token salah → 401; token valid → jalan", async () => {
    const { handle, echo } = setup({ enforceAppCheck: true });
    expect((await handle("echo", post({}))).status).toBe(401);
    expect((await handle("echo", post({}, { "x-firebase-appcheck": "salah" }))).status).toBe(401);
    expect(echo).not.toHaveBeenCalled();
    expect((await handle("echo", post({}, { "x-firebase-appcheck": "appcheck-valid" }))).status).toBe(200);
  });
});

describe("createApiHandler: permintaan & error", () => {
  it("nama endpoint tidak dikenal (termasuk properti bawaan objek) → 404", async () => {
    const { handle } = setup();
    for (const name of ["hapusSemua", "toString", "__proto__", "constructor"]) {
      const res = await read(await handle(name, post({})));
      expect(res.status).toBe(404);
      expect(res.body.error).toMatchObject({ code: "not-found" });
    }
  });

  it("body bukan JSON → 400 invalid-argument", async () => {
    const { handle } = setup();
    const res = await read(await handle("echo", post("{bukan json")));
    expect(res).toMatchObject({ status: 400, body: { error: { code: "invalid-argument" } } });
  });

  it("ApiError diteruskan dengan status, kode, pesan, dan detail", async () => {
    const { handle } = setup();
    const res = await read(await handle("denied", post({})));
    expect(res).toEqual({
      status: 403,
      body: { error: { code: "permission-denied", message: "Hanya admin grup yang bisa melakukan ini.", details: { reason: "x" } } },
    });
  });

  it("error tak terduga → 500 dengan pesan umum; detail internal tidak bocor ke klien", async () => {
    const { handle } = setup();
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const res = await read(await handle("crash", post({})));
    expect(res.status).toBe(500);
    expect(res.body.error).toMatchObject({ code: "internal" });
    expect(JSON.stringify(res.body)).not.toContain("rahasia");
  });

  it("IP klien diambil dari header yang diisi Vercel", async () => {
    const { handle } = setup();
    const res = await read(await handle("echo", post({}, { "x-forwarded-for": "203.0.113.7, 10.0.0.1" })));
    expect(res.body.result).toMatchObject({ ip: "203.0.113.7" });
  });

  it("respons tidak boleh di-cache", async () => {
    const { handle } = setup();
    expect((await handle("echo", post({}))).headers.get("cache-control")).toBe("no-store");
  });
});

describe("createCronHandler", () => {
  const cron = (secret: string) => {
    const run = vi.fn(async () => ({ processed: 2, delivered: 1 }));
    return { handle: createCronHandler({ secret: () => secret, run }), run };
  };
  const get = (authorization?: string) =>
    new Request("https://tally.test/api/cron/reminders", { headers: authorization ? { authorization } : {} });

  it("menjalankan tugas bila header sama persis dengan Bearer CRON_SECRET", async () => {
    const { handle, run } = cron("rahasia-cron-panjang");
    vi.spyOn(console, "log").mockImplementation(() => undefined);
    const res = await read(await handle(get("Bearer rahasia-cron-panjang")));
    expect(res).toEqual({ status: 200, body: { result: { processed: 2, delivered: 1 } } });
    expect(run).toHaveBeenCalledOnce();
  });

  it("menolak tanpa header, secret salah, atau CRON_SECRET belum diisi", async () => {
    for (const [secret, header] of [
      ["rahasia-cron-panjang", undefined],
      ["rahasia-cron-panjang", "Bearer salah"],
      ["", "Bearer"],
    ] as const) {
      const { handle, run } = cron(secret);
      expect((await handle(get(header))).status).toBe(401);
      expect(run).not.toHaveBeenCalled();
    }
  });

  it("secret kosong selalu ditolak, termasuk header yang persis 'Bearer ' (Headers memangkas spasi, jadi diuji langsung)", () => {
    expect(isCronAuthorized("Bearer ", "")).toBe(false);
    expect(isCronAuthorized("", "")).toBe(false);
    expect(isCronAuthorized("Bearer rahasia", "rahasia")).toBe(true);
    expect(isCronAuthorized("Bearer rahasiaX", "rahasia")).toBe(false);
  });
});
