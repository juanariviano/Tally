import { createHash, randomBytes } from "node:crypto";

/** Token undangan: 32 byte acak (256 bit, > 128 bit yang disyaratkan) dalam base64url. */
export function newInviteToken(): string {
  return randomBytes(32).toString("base64url");
}

/** ID dokumen undangan = SHA-256(token). Token mentah tidak pernah disimpan. */
export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** Hash pendek untuk kunci rate limit (mis. IP) agar data mentah tidak tersimpan. */
export function shortHash(value: string): string {
  return createHash("sha256").update(value).digest("hex").slice(0, 32);
}
