import type { PrismaClient } from "@/server/platform/database/prisma-client";
import type { IdGenerator } from "@/server/platform/ids/id-generator.port";
import type { PermissionCatalogEntry } from "../domain/permission-catalog";
import type { OneTimeGrant, RoleDefinition } from "../domain/ready-made-roles";
import type { AccessCatalogStore, PermissionRequirementPair } from "../application/ports/access-catalog.port";

/** Stores the permission catalog and seeded roles in PostgreSQL. Each method runs in one transaction. */
export class PrismaAccessCatalog implements AccessCatalogStore {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly ids: IdGenerator,
  ) {}

  async replacePermissions(entries: readonly PermissionCatalogEntry[]): Promise<void> {
    await this.prisma.$transaction([
      ...entries.map((entry) => {
        const data = {
          group: entry.group,
          nameAr: entry.nameAr,
          nameEn: entry.nameEn,
          descriptionAr: entry.descriptionAr,
          descriptionEn: entry.descriptionEn,
          isSensitive: entry.sensitive,
          position: entry.position,
        };
        return this.prisma.permission.upsert({ where: { key: entry.key }, create: { key: entry.key, ...data }, update: data });
      }),
      this.prisma.permission.deleteMany({ where: { key: { notIn: entries.map((entry) => entry.key) } } }),
    ]);
  }

  async replaceRequirements(pairs: readonly PermissionRequirementPair[]): Promise<void> {
    await this.prisma.$transaction([
      this.prisma.permissionRequirement.deleteMany({}),
      this.prisma.permissionRequirement.createMany({ data: [...pairs] }),
    ]);
  }

  async upsertOwnerRole(role: RoleDefinition): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const names = { nameAr: role.nameAr, nameEn: role.nameEn, descriptionAr: role.descriptionAr, descriptionEn: role.descriptionEn };
      const saved = await tx.role.upsert({
        where: { key: role.key },
        create: { id: this.ids.newId(), key: role.key, ...names, isSystem: true, isFixed: true },
        update: { ...names, isSystem: true, isFixed: true },
      });
      await tx.rolePermission.deleteMany({ where: { roleId: saved.id } });
      await tx.rolePermission.createMany({ data: role.permissions.map((permissionKey) => ({ roleId: saved.id, permissionKey })) });
    });
  }

  async createRoleIfNeverSeeded(role: RoleDefinition): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      const marked = await tx.seededRole.createMany({ data: [{ key: role.key }], skipDuplicates: true });
      if (marked.count === 0) return false;
      const existing = await tx.role.findUnique({ where: { key: role.key } });
      if (existing) return false;
      await tx.role.create({
        data: {
          id: this.ids.newId(),
          key: role.key,
          nameAr: role.nameAr,
          nameEn: role.nameEn,
          descriptionAr: role.descriptionAr,
          descriptionEn: role.descriptionEn,
          isSystem: true,
          isFixed: false,
          permissions: { create: role.permissions.map((permissionKey) => ({ permissionKey })) },
        },
      });
      return true;
    });
  }

  /** The grant's marker shares `seeded_role` with the ready-made roles, prefixed `grant:`. */
  async applyGrantOnce(grant: OneTimeGrant): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      const marked = await tx.seededRole.createMany({ data: [{ key: `grant:${grant.key}` }], skipDuplicates: true });
      if (marked.count === 0) return false;
      const role = await tx.role.findUnique({ where: { key: grant.roleKey }, include: { permissions: true } });
      if (!role) return false;
      const held = new Set(role.permissions.map((row) => row.permissionKey));
      if (!held.has(grant.onlyIfRoleHas) || held.has(grant.permission)) return false;
      await tx.rolePermission.create({ data: { roleId: role.id, permissionKey: grant.permission } });
      return true;
    });
  }
}
