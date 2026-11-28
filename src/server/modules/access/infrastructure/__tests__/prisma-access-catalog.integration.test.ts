import "dotenv/config";
import { afterAll, describe, expect, it } from "vitest";
import { ALL_PERMISSIONS } from "@/shared/vocabulary/permissions";
import { createPrismaClient } from "@/server/platform/database/prisma-client";
import { UuidV7Generator } from "@/server/platform/ids/uuid-v7-generator";
import { SyncPermissionCatalog } from "../../application/sync-permission-catalog.use-case";
import { PrismaAccessCatalog } from "../prisma-access-catalog";

/** Needs PostgreSQL with migrations applied. Runs the real sync twice, as two deploys would. */
describe("PrismaAccessCatalog (PostgreSQL)", () => {
  const prisma = createPrismaClient(process.env.DATABASE_URL ?? "");
  const sync = new SyncPermissionCatalog(new PrismaAccessCatalog(prisma, new UuidV7Generator()));

  afterAll(() => prisma.$disconnect());

  it("stores every permission and the owner role with all of them", async () => {
    await sync.execute();

    expect(await prisma.permission.count()).toBe(ALL_PERMISSIONS.length);
    const owner = await prisma.role.findUniqueOrThrow({ where: { key: "owner" }, include: { permissions: true } });
    expect(owner.permissions).toHaveLength(ALL_PERMISSIONS.length);
    expect(await prisma.permissionRequirement.findUnique({ where: { permissionKey_requiresKey: { permissionKey: "breaking", requiresKey: "publish" } } })).not.toBeNull();
  });

  it("keeps the owner's edits to a ready-made role on the next deploy", async () => {
    await sync.execute();
    const writer = await prisma.role.findUniqueOrThrow({ where: { key: "writer" } });
    await prisma.rolePermission.deleteMany({ where: { roleId: writer.id, permissionKey: "media" } });

    const result = await sync.execute();

    expect(result.rolesCreated).toEqual([]);
    const keys = (await prisma.rolePermission.findMany({ where: { roleId: writer.id } })).map((row) => row.permissionKey);
    expect(keys.sort()).toEqual(["draft", "editOwn"]);

    await prisma.rolePermission.create({ data: { roleId: writer.id, permissionKey: "media" } });
  });
});
