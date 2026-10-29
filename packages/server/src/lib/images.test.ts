import { describe, expect, it } from "vitest";
import { decodeImage } from "./images";

const bytes = (...values: (number | string)[]) =>
  Buffer.concat(values.map((v) => (typeof v === "string" ? Buffer.from(v, "latin1") : Buffer.from([v]))));
const payload = (mimeType: string, data: Buffer) => ({ mimeType, dataBase64: data.toString("base64") });

const JPEG = bytes(0xff, 0xd8, 0xff, 0xe0, "isi foto");
const PNG = bytes(0x89, "PNG\r\n\x1a\n", "isi foto");
const WEBP = bytes("RIFF", 0, 0, 0, 0, "WEBPVP8 ", "isi foto");
const HEIC = bytes(0, 0, 0, 0x18, "ftypheic", "isi foto");

describe("decodeImage", () => {
  it("mengembalikan byte gambar bila isinya cocok dengan tipe yang diklaim", () => {
    expect(decodeImage(payload("image/jpeg", JPEG), 1000).equals(JPEG)).toBe(true);
    expect(decodeImage(payload("image/png", PNG), 1000).equals(PNG)).toBe(true);
    expect(decodeImage(payload("image/webp", WEBP), 1000).equals(WEBP)).toBe(true);
    expect(decodeImage(payload("image/heic", HEIC), 1000).equals(HEIC)).toBe(true);
  });

  it("menolak file yang isinya tidak cocok dengan tipe yang diklaim klien", () => {
    expect(() => decodeImage(payload("image/jpeg", PNG), 1000)).toThrow(expect.objectContaining({ code: "invalid-argument" }));
    const html = Buffer.from("<html><script>alert(1)</script></html>");
    expect(() => decodeImage(payload("image/png", html), 1000)).toThrow(expect.objectContaining({ code: "invalid-argument" }));
  });

  it("menolak ukuran byte di atas batas (batas di skema hanya perkiraan dari panjang base64)", () => {
    expect(() => decodeImage(payload("image/jpeg", JPEG), JPEG.length - 1)).toThrow(
      expect.objectContaining({ code: "invalid-argument" }),
    );
    expect(decodeImage(payload("image/jpeg", JPEG), JPEG.length).length).toBe(JPEG.length);
  });

  it("menolak tipe yang tidak dikenal walau byte-nya gambar", () => {
    expect(() => decodeImage(payload("image/gif", JPEG), 1000)).toThrow(expect.objectContaining({ code: "invalid-argument" }));
  });
});
