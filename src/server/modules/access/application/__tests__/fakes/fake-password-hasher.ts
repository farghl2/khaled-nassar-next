import type { PasswordHasher } from "../../ports/password-hasher.port";

/** Readable fake: the "hash" of x is "hashed:x". Counts verifications to test equal timing paths. */
export class FakePasswordHasher implements PasswordHasher {
  verifications = 0;

  async hash(password: string): Promise<string> {
    return `hashed:${password}`;
  }

  async verify(hash: string, password: string): Promise<boolean> {
    this.verifications += 1;
    return hash === `hashed:${password}`;
  }
}
