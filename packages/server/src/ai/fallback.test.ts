import { describe, expect, it, vi } from "vitest";
import type { AiReceipt } from "@tally/core";
import { withFallback } from "./fallback";
import { ReceiptReadError, type ReceiptReader } from "./reader";

const receipt = (total: number): AiReceipt => ({
  isReceipt: true,
  merchant: null,
  date: null,
  currency: "IDR",
  items: [{ name: "Teh", quantity: 1, total }],
  subtotal: total,
  tax: 0,
  service: 0,
  discount: 0,
  otherCharges: 0,
  total,
});

function reader(result: AiReceipt | Error): ReceiptReader & { read: ReturnType<typeof vi.fn> } {
  return { read: vi.fn(async () => (result instanceof Error ? Promise.reject(result) : result)) };
}

const image = Buffer.from("foto");

describe("withFallback", () => {
  it("model utama berhasil → cadangan tidak dipanggil (hemat kuota)", async () => {
    const primary = reader(receipt(1000));
    const fallback = reader(receipt(2000));
    await expect(withFallback(primary, fallback).read(image, "image/jpeg")).resolves.toEqual(receipt(1000));
    expect(fallback.read).not.toHaveBeenCalled();
  });

  it("model utama penuh (503) → hasil dari model cadangan", async () => {
    const primary = reader(new ReceiptReadError("Gemini HTTP 503: high demand", "unavailable"));
    const fallback = reader(receipt(2000));
    await expect(withFallback(primary, fallback).read(image, "image/png")).resolves.toEqual(receipt(2000));
    expect(fallback.read).toHaveBeenCalledWith(image, "image/png");
  });

  it("model utama timeout (AbortSignal.timeout) → hasil dari model cadangan", async () => {
    const primary = reader(new DOMException("The operation was aborted due to timeout", "TimeoutError"));
    const fallback = reader(receipt(2000));
    await expect(withFallback(primary, fallback).read(image, "image/jpeg")).resolves.toEqual(receipt(2000));
  });

  it("foto tidak terbaca → TIDAK dicoba ulang (masalahnya di foto, bukan di server)", async () => {
    const unreadable = new ReceiptReadError("Respons Gemini tidak sesuai skema.", "unreadable");
    const fallback = reader(receipt(2000));
    await expect(withFallback(reader(unreadable), fallback).read(image, "image/jpeg")).rejects.toBe(unreadable);
    expect(fallback.read).not.toHaveBeenCalled();
  });

  it("keduanya gagal → 'unavailable' yang menyebut kedua penyebab (untuk log)", async () => {
    const primary = reader(new DOMException("timeout utama", "TimeoutError"));
    const fallback = reader(new ReceiptReadError("Gemini HTTP 429: quota", "unavailable"));
    const result = withFallback(primary, fallback).read(image, "image/jpeg");
    await expect(result).rejects.toBeInstanceOf(ReceiptReadError);
    await expect(result).rejects.toMatchObject({ kind: "unavailable", message: expect.stringMatching(/timeout utama.*429/s) });
  });

  it("cadangan salah baca → error 'unreadable' dari cadangan diteruskan apa adanya", async () => {
    const unreadable = new ReceiptReadError("Respons cadangan bukan JSON.", "unreadable");
    const primary = reader(new ReceiptReadError("Gemini HTTP 503", "unavailable"));
    await expect(withFallback(primary, reader(unreadable)).read(image, "image/jpeg")).rejects.toBe(unreadable);
  });
});
