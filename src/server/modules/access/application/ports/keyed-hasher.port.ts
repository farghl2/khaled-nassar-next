/**
 * Hashes short codes with a server-side key (HMAC), so a copy of the database alone isn't enough
 * to guess them. Used for backup codes, which are too short for a plain hash.
 */
export interface KeyedHasher {
  hash(value: string): string;
}
