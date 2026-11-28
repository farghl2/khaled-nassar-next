import { createHash, randomBytes } from "node:crypto";
import type { TokenGenerator } from "../application/ports/token-generator.port";

/** 32 random bytes for the cookie; SHA-256 for storage (a stolen database can't be used to sign in). */
export class NodeTokenGenerator implements TokenGenerator {
  newToken(): string {
    return randomBytes(32).toString("base64url");
  }

  hash(value: string): string {
    return createHash("sha256").update(value).digest("hex");
  }
}
