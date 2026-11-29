export interface BackupCodeRepository {
  /** Replaces all of a person's codes with these hashes. */
  replaceForUser(userId: string, codeHashes: readonly string[]): Promise<void>;
  /** Marks an unused code with this hash as used. Returns false when there is none. */
  useCode(userId: string, codeHash: string, now: Date): Promise<boolean>;
}
