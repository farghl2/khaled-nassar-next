import type { SecretBox } from "@/server/platform/crypto/secret-box.port";

export class ReversibleSecretBox implements SecretBox {
  seal(plain: string): Uint8Array {
    return new TextEncoder().encode(`sealed:${plain}`);
  }

  open(sealed: Uint8Array): string {
    return new TextDecoder().decode(sealed).replace(/^sealed:/, "");
  }
}
