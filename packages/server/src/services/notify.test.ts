import { expect, it, vi } from "vitest";
import { sendPush } from "./notify";

const { sendEachForMulticast } = vi.hoisted(() => ({
  sendEachForMulticast: vi.fn().mockResolvedValue({ responses: [{ success: true }], successCount: 1 }),
}));

vi.mock("../lib/admin", () => ({ messaging: () => ({ sendEachForMulticast }) }));
vi.mock("../lib/refs", () => ({
  devicesCol: () => ({ get: async () => ({ empty: false, docs: [{ get: () => "token-perangkat-uji" }] }) }),
}));

it("push hanya membawa identitas penerima agar detail pembayaran tetap di kotak masuk", async () => {
  expect(await sendPush("uid-penerima")).toBe(1);
  expect(sendEachForMulticast).toHaveBeenCalledWith({
    tokens: ["token-perangkat-uji"],
    data: { recipientUid: "uid-penerima" },
  });
});
