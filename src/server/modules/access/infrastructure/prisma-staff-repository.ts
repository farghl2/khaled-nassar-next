import type { PrismaClient } from "@/server/platform/database/prisma-client";
import { isPermission } from "@/shared/vocabulary/permissions";
import { StaffMember } from "../domain/staff-member";
import type { StaffRepository, StaffRole } from "../application/ports/staff-repository.port";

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

  async findRole(roleId: string): Promise<StaffRole | null> {
    return this.findRoleWhere({ id: roleId });
  }

  async findRoleByKey(key: string): Promise<StaffRole | null> {
    return this.findRoleWhere({ key });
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
