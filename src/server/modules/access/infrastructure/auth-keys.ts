import { hkdfSync } from "node:crypto";

/**
 * One master key (AUTH_ENCRYPTION_KEY) gives each use its own key through HKDF,
 * so the encryption key and the hashing key are never the same bytes.
 */
export type AuthKeyUse = "totp-secret-encryption" | "backup-code-hashing";

export function deriveAuthKey(masterKeyBase64: string | undefined, use: AuthKeyUse): Buffer {
  if (!masterKeyBase64) throw new Error("AUTH_ENCRYPTION_KEY is not set");
  const master = Buffer.from(masterKeyBase64, "base64");
  if (master.length !== 32) throw new Error("AUTH_ENCRYPTION_KEY must be 32 bytes, base64-encoded");
  return Buffer.from(hkdfSync("sha256", master, Buffer.alloc(0), use, 32));
}
