import { randomInt } from "node:crypto";

/**
 * One-time backup codes for a lost phone (A-AUTH-01): ten codes like "k7m2-x9pq",
 * 40 bits each, shown once and stored only as hashes.
 */
export const BACKUP_CODE_COUNT = 10;
export const BACKUP_CODE_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";

export function generateBackupCodes(): string[] {
  const codes = new Set<string>();
  while (codes.size < BACKUP_CODE_COUNT) {
    const chars = Array.from({ length: 8 }, () => BACKUP_CODE_ALPHABET[randomInt(BACKUP_CODE_ALPHABET.length)]).join("");
    codes.add(`${chars.slice(0, 4)}-${chars.slice(4)}`);
  }
  return [...codes];
}

/** Codes are compared without case, spaces or the dash. */
export function normalizeBackupCode(typed: string): string {
  return typed.toLowerCase().replace(/[\s-]/g, "");
}
