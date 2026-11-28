import type { PrismaClient } from "@/server/platform/database/prisma-client";
import type { IdGenerator } from "@/server/platform/ids/id-generator.port";
import type { AuditEntry, AuditLog } from "./audit-log.port";
import { redactSecrets } from "./redact-secrets";

/** Writes audit entries to the append-only `audit_log` table. */
export class PrismaAuditLog implements AuditLog {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly ids: IdGenerator,
  ) {}

  async record(entry: AuditEntry): Promise<void> {
    await this.prisma.auditLog.create({
      data: {
        id: this.ids.newId(),
        userId: entry.actorId,
        action: entry.action,
        entityType: entry.entityType,
        entityId: entry.entityId ?? null,
        revisionId: entry.revisionId ?? null,
        details: entry.details ? (redactSecrets(entry.details) as object) : undefined,
      },
    });
  }
}
