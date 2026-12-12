import { createHash, createPrivateKey, createPublicKey } from "node:crypto";
import type { ServiceAccountKeys } from "../application/ports/site-settings-ports";

/**
 * The key's fingerprint (spec 08 §4): SHA-256 of its public part, first 12 hex characters. Safe to show and
 * to audit; it tells two keys apart without revealing either.
 */
export class NodeServiceAccountKeys implements ServiceAccountKeys {
  fingerprint(privateKeyPem: string): string | null {
    try {
      const publicKey = createPublicKey(createPrivateKey(privateKeyPem)).export({ type: "spki", format: "der" });
      return createHash("sha256").update(publicKey).digest("hex").slice(0, 12);
    } catch {
      return null;
    }
  }
}
