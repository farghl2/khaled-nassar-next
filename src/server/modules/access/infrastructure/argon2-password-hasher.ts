import { hash, verify } from "@node-rs/argon2";
import type { PasswordHasher } from "../application/ports/password-hasher.port";

/**
 * Argon2id with the OWASP minimum settings (ADR 007): 19 MiB memory, 2 iterations, 1 lane.
 * `algorithm: 2` is Argon2id; the library exports it as a const enum, which isolated modules can't read.
 */
export const ARGON2_OPTIONS = { algorithm: 2, memoryCost: 19_456, timeCost: 2, parallelism: 1 } as const;

export class Argon2PasswordHasher implements PasswordHasher {
  hash(password: string): Promise<string> {
    return hash(password, ARGON2_OPTIONS);
  }

  async verify(passwordHash: string, password: string): Promise<boolean> {
    try {
      return await verify(passwordHash, password);
    } catch {
      return false;
    }
  }
}
