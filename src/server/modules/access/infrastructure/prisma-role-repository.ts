import type { PrismaClient } from "@/server/platform/database/prisma-client";
import { isPermission } from "@/shared/vocabulary/permissions";
import { Role } from "../domain/role";
import type { RoleRepository } from "../application/ports/role-repository.port";

type RoleWithMetaRow = {
  id: string;
  key: string;
  nameAr: string;
  nameEn: string;
  descriptionAr: string | null;
  descriptionEn: string | null;
  isSystem: boolean;
  isFixed: boolean;
  permissions: Array<{ permissionKey: string }>;
  _count: { users: number };
};

export class PrismaRoleRepository implements RoleRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findAll(): Promise<Role[]> {
    const rows = await this.prisma.role.findMany({
      orderBy: [{ isFixed: "desc" }, { isSystem: "desc" }, { createdAt: "asc" }],
      include: {
        permissions: { select: { permissionKey: true } },
        _count: { select: { users: true } },
      },
    });
    return rows.map(toDomain);
  }

  async findById(id: string): Promise<Role | null> {
    const row = await this.prisma.role.findUnique({
      where: { id },
      include: {
        permissions: { select: { permissionKey: true } },
        _count: { select: { users: true } },
      },
    });
    return row ? toDomain(row) : null;
  }

  async findByKey(key: string): Promise<Role | null> {
    const row = await this.prisma.role.findUnique({
      where: { key },
      include: {
        permissions: { select: { permissionKey: true } },
        _count: { select: { users: true } },
      },
    });
    return row ? toDomain(row) : null;
  }

  async create(role: Role): Promise<void> {
    const p = role.props;
    await this.prisma.role.create({
      data: {
        id: p.id,
        key: p.key,
        nameAr: p.nameAr,
        nameEn: p.nameEn,
        descriptionAr: p.descriptionAr,
        descriptionEn: p.descriptionEn,
        isSystem: p.isSystem,
        isFixed: p.isFixed,
        permissions: {
          create: p.permissions.map((permissionKey) => ({ permissionKey })),
        },
      },
    });
  }

  async save(role: Role): Promise<void> {
    const p = role.props;
    await this.prisma.$transaction([
      this.prisma.role.update({
        where: { id: p.id },
        data: {
          nameAr: p.nameAr,
          nameEn: p.nameEn,
          descriptionAr: p.descriptionAr,
          descriptionEn: p.descriptionEn,
        },
      }),
      this.prisma.rolePermission.deleteMany({ where: { roleId: p.id } }),
      this.prisma.rolePermission.createMany({
        data: p.permissions.map((permissionKey) => ({ roleId: p.id, permissionKey })),
      }),
    ]);
  }

  async delete(id: string): Promise<void> {
    await this.prisma.role.delete({ where: { id } });
  }
}

function toDomain(row: RoleWithMetaRow): Role {
  return new Role({
    id: row.id,
    key: row.key,
    nameAr: row.nameAr,
    nameEn: row.nameEn,
    descriptionAr: row.descriptionAr,
    descriptionEn: row.descriptionEn,
    isSystem: row.isSystem,
    isFixed: row.isFixed,
    memberCount: row._count.users,
    permissions: row.permissions.map((p) => p.permissionKey).filter(isPermission),
  });
}
