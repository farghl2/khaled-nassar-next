import { createHash, randomBytes } from "node:crypto";
import type { PreviewTokens } from "../application/ports/article-ports";

/** 32 random bytes, URL-safe; only the SHA-256 is stored (spec 03 §4 CreatePreviewLink). */
export class NodePreviewTokens implements PreviewTokens {
  random(): string {
    return randomBytes(32).toString("base64url");
  }

  hash(token: string): string {
    return createHash("sha256").update(token).digest("hex");
  }
}
