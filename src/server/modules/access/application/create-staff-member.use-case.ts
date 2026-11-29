import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { IdGenerator } from "@/server/platform/ids/id-generator.port";
import { requireOwner, type Actor } from "@/server/platform/permissions/actor";
import type { StaffMemberDto } from "@/shared/contracts/staff.contract";
import { EmailTakenError, OwnerProtectedError, RoleNotFoundError, WeakPasswordError } from "../domain/access-errors";
import { checkPassword } from "../domain/password-policy";
import { StaffMember } from "../domain/staff-member";
import type { PasswordHasher } from "./ports/password-hasher.port";
import type { StaffRepository } from "./ports/staff-repository.port";
import { toStaffMemberView } from "./staff-member-view";

export type CreateStaffInput = {
  name: string;
  email: string;
  password: string;
  roleId: string;
  accessEndsAt?: Date | null;
  mustChangePassword: boolean;
};

/** Owner creates a new staff account (A-USER-01). Never emails anything; the owner shares the initial password. */
export class CreateStaffMember {
  constructor(
    private readonly staff: StaffRepository,
    private readonly hasher: PasswordHasher,
    private readonly audit: AuditLog,
    private readonly ids: IdGenerator,
    private readonly clock: ClockPort,
  ) {}

  async execute(actor: Actor, input: CreateStaffInput): Promise<StaffMemberDto> {
    requireOwner(actor);

    const email = input.email.trim().toLowerCase();
    const existing = await this.staff.findByEmail(email);
    if (existing) throw new EmailTakenError();

    const role = await this.staff.findRole(input.roleId);
    if (!role) throw new RoleNotFoundError();
    if (role.key === "owner") throw new OwnerProtectedError();

    const problems = checkPassword(input.password, email);
    if (problems.length > 0) throw new WeakPasswordError("password", problems);

    const now = this.clock.now();
    const member = new StaffMember({
      id: this.ids.newId(),
      name: input.name.trim(),
      email,
      passwordHash: await this.hasher.hash(input.password),
      roleId: role.id,
      status: "active",
      mustChangePassword: input.mustChangePassword,
      twoFactorEnabled: false,
      twoFactorSecret: null,
      twoFactorPendingSecret: null,
      twoFactorLastStep: null,
      accessEndsAt: input.accessEndsAt ?? null,
      lastSignInAt: null,
      dashboardLanguage: "ar",
      failedSignInCount: 0,
      lockedUntil: null,
      lockCount: 0,
      removedAt: null,
      createdAt: now,
    });

    await this.staff.create(member, actor.id);
    await this.audit.record({
      actorId: actor.id,
      action: "staff_created",
      entityType: "app_user",
      entityId: member.id,
      details: { email, roleKey: role.key },
    });

    return toStaffMemberView(member, role);
  }
}
