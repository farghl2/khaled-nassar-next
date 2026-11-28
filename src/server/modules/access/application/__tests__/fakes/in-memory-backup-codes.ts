import type { BackupCodeRepository } from "../../ports/backup-code-repository.port";

export class InMemoryBackupCodes implements BackupCodeRepository {
  codes = new Map<string, { hash: string; usedAt: Date | null }[]>();

  async replaceForUser(userId: string, codeHashes: readonly string[]): Promise<void> {
    this.codes.set(userId, codeHashes.map((hash) => ({ hash, usedAt: null })));
  }

  async useCode(userId: string, codeHash: string, now: Date): Promise<boolean> {
    const code = this.codes.get(userId)?.find((entry) => entry.hash === codeHash && entry.usedAt === null);
    if (!code) return false;
    code.usedAt = now;
    return true;
  }
}
