import type { PrismaClient } from "@/server/platform/database/prisma-client";
import type { IdGenerator } from "@/server/platform/ids/id-generator.port";
import type { BackupCodeRepository } from "../application/ports/backup-code-repository.port";

export class PrismaBackupCodeRepository implements BackupCodeRepository {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly ids: IdGenerator,
  ) {}

  async replaceForUser(userId: string, codeHashes: readonly string[]): Promise<void> {
    await this.prisma.$transaction([
      this.prisma.backupCode.deleteMany({ where: { userId } }),
      this.prisma.backupCode.createMany({ data: codeHashes.map((codeHash) => ({ id: this.ids.newId(), userId, codeHash })) }),
    ]);
  }

  /** One conditional update, so two requests can't both use the same code. */
  async useCode(userId: string, codeHash: string, now: Date): Promise<boolean> {
    const { count } = await this.prisma.backupCode.updateMany({ where: { userId, codeHash, usedAt: null }, data: { usedAt: now } });
    return count === 1;
  }
}
