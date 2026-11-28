import { createHmac } from "node:crypto";
import type { KeyedHasher } from "../application/ports/keyed-hasher.port";

/** HMAC-SHA256 with a server key: without the key, a stolen hash can't be checked against guesses. */
export class HmacKeyedHasher implements KeyedHasher {
  constructor(private readonly key: Buffer) {}

  hash(value: string): string {
    return createHmac("sha256", this.key).update(value).digest("hex");
  }
}
