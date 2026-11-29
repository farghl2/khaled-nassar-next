import type { PrismaClient } from "@/server/platform/database/prisma-client";
import { isPermission } from "@/shared/vocabulary/permissions";
import { StaffMember } from "../domain/staff-member";
import type { StaffActivityRecord, StaffListFilter, StaffRepository, StaffRole } from "../application/ports/staff-repository.port";

type AppUserRow = NonNullable<Awaited<ReturnType<PrismaClient["appUser"]["findUnique"]>>>;

export class PrismaStaffRepository implements StaffRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findByEmail(email: string): Promise<StaffMember | null> {
    // Emails are stored lowercased, so an exact match on the lowercased input is enough.
    const row = await this.prisma.appUser.findFirst({ where: { email: email.toLowerCase() } });
    return row ? toDomain(row) : null;
  }

  async findById(id: string): Promise<StaffMember | null> {
    const row = await this.prisma.appUser.findUnique({ where: { id } });
    return row ? toDomain(row) : null;
  }

  async list(filter: StaffListFilter): Promise<{ items: StaffMember[]; total: number }> {
    const q = filter.q?.trim();
    const where = {
      ...(filter.status ? { status: filter.status } : {}),
      ...(filter.roleId ? { roleId: filter.roleId } : {}),
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: "insensitive" as const } },
              { email: { contains: q, mode: "insensitive" as const } },
            ],
          }
        : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.appUser.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (filter.page - 1) * filter.pageSize,
        take: filter.pageSize,
      }),
      this.prisma.appUser.count({ where }),
    ]);
    return { items: rows.map(toDomain), total };
  }

  async findRole(roleId: string): Promise<StaffRole | null> {
    return this.findRoleWhere({ id: roleId });
  }

  async findRoleByKey(key: string): Promise<StaffRole | null> {
    return this.findRoleWhere({ key });
  }

  async listRoles(): Promise<StaffRole[]> {
    const roles = await this.prisma.role.findMany({ include: { permissions: true }, orderBy: { createdAt: "asc" } });
    return roles.map((role) => ({
      id: role.id,
      key: role.key,
      nameAr: role.nameAr,
      nameEn: role.nameEn,
      permissions: role.permissions.map((row) => row.permissionKey).filter(isPermission),
    }));
  }

  async listActivity(userId: string, page: number, pageSize: number): Promise<{ items: StaffActivityRecord[]; total: number }> {
    const where = { userId };
    const [rows, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.auditLog.count({ where }),
    ]);
    return {
      items: rows.map((row) => ({
        id: row.id,
        action: row.action,
        entityType: row.entityType,
        entityId: row.entityId,
        details: row.details && typeof row.details === "object" && !Array.isArray(row.details) ? (row.details as Record<string, unknown>) : null,
        createdAt: row.createdAt,
      })),
      total,
    };
  }

  async ownerExists(): Promise<boolean> {
    return (await this.prisma.appUser.count({ where: { role: { key: "owner" } } })) > 0;
  }

  async create(member: StaffMember, createdById: string | null): Promise<void> {
    await this.prisma.appUser.create({ data: { ...toRow(member), id: member.id, createdById } });
  }

  async save(member: StaffMember): Promise<void> {
    await this.prisma.appUser.update({ where: { id: member.id }, data: toRow(member) });
  }

  async expireAccessBefore(now: Date): Promise<string[]> {
    return this.prisma.$transaction(async (tx) => {
      const due = await tx.appUser.findMany({
        where: { status: "active", removedAt: null, accessEndsAt: { lt: now } },
        select: { id: true },
      });
      if (due.length === 0) return [];
      const ids = due.map((row) => row.id);
      await tx.appUser.updateMany({
        where: { id: { in: ids }, status: "active" },
        data: { status: "expired" },
      });
      return ids;
    });
  }

  private async findRoleWhere(where: { id: string } | { key: string }): Promise<StaffRole | null> {
    const role = await this.prisma.role.findUnique({ where: where as { id: string }, include: { permissions: true } });
    if (!role) return null;
    return {
      id: role.id,
      key: role.key,
      nameAr: role.nameAr,
      nameEn: role.nameEn,
      permissions: role.permissions.map((row) => row.permissionKey).filter(isPermission),
    };
  }
}

function toDomain(row: AppUserRow): StaffMember {
  return new StaffMember({
    id: row.id,
    name: row.name,
    email: row.email,
    passwordHash: row.passwordHash,
    roleId: row.roleId,
    status: row.status,
    mustChangePassword: row.mustChangePassword,
    twoFactorEnabled: row.twoFactorEnabled,
    twoFactorSecret: row.twoFactorSecret ? new Uint8Array(row.twoFactorSecret) : null,
    twoFactorPendingSecret: row.twoFactorPendingSecret ? new Uint8Array(row.twoFactorPendingSecret) : null,
    twoFactorLastStep: row.twoFactorLastStep === null ? null : Number(row.twoFactorLastStep),
    accessEndsAt: row.accessEndsAt,
    lastSignInAt: row.lastSignInAt,
    dashboardLanguage: row.dashboardLanguage,
    failedSignInCount: row.failedSignInCount,
    lockedUntil: row.lockedUntil,
    lockCount: row.lockCount,
    removedAt: row.removedAt,
    createdAt: row.createdAt,
  });
}

function toRow(member: StaffMember) {
  const p = member.props;
  return {
    name: p.name,
    email: p.email.toLowerCase(),
    passwordHash: p.passwordHash,
    roleId: p.roleId,
    status: p.status,
    mustChangePassword: p.mustChangePassword,
    twoFactorEnabled: p.twoFactorEnabled,
    twoFactorSecret: p.twoFactorSecret ? Buffer.from(p.twoFactorSecret) : null,
    twoFactorPendingSecret: p.twoFactorPendingSecret ? Buffer.from(p.twoFactorPendingSecret) : null,
    twoFactorLastStep: p.twoFactorLastStep === null ? null : BigInt(p.twoFactorLastStep),
    accessEndsAt: p.accessEndsAt,
    lastSignInAt: p.lastSignInAt,
    dashboardLanguage: p.dashboardLanguage,
    failedSignInCount: p.failedSignInCount,
    lockedUntil: p.lockedUntil,
    lockCount: p.lockCount,
    removedAt: p.removedAt,
  };
}
