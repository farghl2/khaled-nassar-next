import { hkdfSync } from "node:crypto";

/**
 * One master key (AUTH_ENCRYPTION_KEY) gives each use its own key through HKDF,
 * so no two uses (2FA secrets, backup codes, the Google key of spec 08) ever share the same bytes.
 */
export type AuthKeyUse =
  | "totp-secret-encryption"
  | "backup-code-hashing"
  | "google-service-account"
  /** Signs the public form tickets (spec 09 §3.6). */
  | "public-form-ticket"
  /** Keys reader IP addresses in rate limits, so no IP is ever stored (spec 09 §3.7). */
  | "reader-ip-hashing";

export function deriveAuthKey(masterKeyBase64: string | undefined, use: AuthKeyUse): Buffer {
  if (!masterKeyBase64) throw new Error("AUTH_ENCRYPTION_KEY is not set");
  const master = Buffer.from(masterKeyBase64, "base64");
  if (master.length !== 32) throw new Error("AUTH_ENCRYPTION_KEY must be 32 bytes, base64-encoded");
  return Buffer.from(hkdfSync("sha256", master, Buffer.alloc(0), use, 32));
}
