import "dotenv/config";
import { afterAll, describe, expect, it } from "vitest";
import { createPrismaClient } from "@/server/platform/database/prisma-client";
import { UuidV7Generator } from "@/server/platform/ids/uuid-v7-generator";
import { PrismaAuditLog } from "../prisma-audit-log";

/** Needs PostgreSQL with migrations applied: `docker compose up -d && pnpm db:deploy`. */
describe("PrismaAuditLog (PostgreSQL)", () => {
  const prisma = createPrismaClient(process.env.DATABASE_URL ?? "");
  const ids = new UuidV7Generator();
  const auditLog = new PrismaAuditLog(prisma, ids);

  afterAll(() => prisma.$disconnect());

  it("records an entry with secrets removed", async () => {
    const entityId = ids.newId();
    await auditLog.record({ actorId: null, action: "role_change", entityType: "role", entityId, details: { before: "writer", password: "nope" } });

    const row = await prisma.auditLog.findFirstOrThrow({ where: { entityId } });
    expect(row.action).toBe("role_change");
    expect(row.details).toEqual({ before: "writer", password: "[redacted]" });
  });

  it("refuses to change an entry (append-only, T-OPS-02)", async () => {
    const entityId = ids.newId();
    await auditLog.record({ actorId: null, action: "sign_in", entityType: "app_user", entityId });

    await expect(prisma.auditLog.updateMany({ where: { entityId }, data: { action: "changed" } })).rejects.toThrow(/append-only/);
  });

  it("refuses to delete an entry", async () => {
    const entityId = ids.newId();
    await auditLog.record({ actorId: null, action: "sign_in", entityType: "app_user", entityId });

    await expect(prisma.auditLog.deleteMany({ where: { entityId } })).rejects.toThrow(/append-only/);
  });
});
