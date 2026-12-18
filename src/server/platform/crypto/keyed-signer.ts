import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * HMAC-SHA256 with one derived key (spec 09 §3.6, §3.7): signs form tickets and turns a reader's IP into a
 * key that can't be reversed. Output is base64url, safe in JSON and rate-limit keys.
 */
export interface KeyedSigner {
  sign(text: string): string;
  /** True when `signature` is the signature of `text`, compared in constant time. */
  verify(text: string, signature: string): boolean;
}

export class HmacKeyedSigner implements KeyedSigner {
  constructor(private readonly key: Buffer) {}

  sign(text: string): string {
    return createHmac("sha256", this.key).update(text, "utf8").digest("base64url");
  }

  verify(text: string, signature: string): boolean {
    const expected = Buffer.from(this.sign(text));
    const given = Buffer.from(signature);
    return expected.length === given.length && timingSafeEqual(expected, given);
  }
}
