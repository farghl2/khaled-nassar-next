import { z } from "zod";
import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import type { ClockPort } from "@/server/platform/clock/clock.port";
import { ConflictError, InvalidInputError, ServiceUnavailableError } from "@/server/platform/errors/application-errors";
import type { IdGenerator } from "@/server/platform/ids/id-generator.port";
import { checkPassword } from "../domain/password-policy";
import { StaffMember } from "../domain/staff-member";
import type { PasswordHasher } from "./ports/password-hasher.port";
import type { StaffRepository } from "./ports/staff-repository.port";

export type CreateOwnerInput = { name: string; email: string; password: string };

const ownerInput = z.object({ name: z.string().trim().min(1).max(120), email: z.string().trim().toLowerCase().pipe(z.email()) });

/**
 * Creates the one owner account from the command line (`pnpm owner:create`). There is no public sign-up:
 * the owner then creates every staff account. 2FA is set up at the owner's first sign-in.
 */
export class CreateOwner {
  constructor(
    private readonly staff: StaffRepository,
    private readonly hasher: PasswordHasher,
    private readonly audit: AuditLog,
    private readonly ids: IdGenerator,
    private readonly clock: ClockPort,
  ) {}

  async execute(input: CreateOwnerInput): Promise<{ id: string }> {
    const parsed = ownerInput.safeParse(input);
    if (!parsed.success) {
      throw new InvalidInputError("INVALID_OWNER", "Check the name and email", z.flattenError(parsed.error).fieldErrors as Record<string, string[]>);
    }
    const { name, email } = parsed.data;

    const problems = checkPassword(input.password, email);
    if (problems.length) throw new InvalidInputError("WEAK_PASSWORD", "Choose a stronger password", { password: problems });

    const ownerRole = await this.staff.findRoleByKey("owner");
    if (!ownerRole) throw new ServiceUnavailableError("CATALOG_NOT_SYNCED", "The owner role doesn't exist yet. Run pnpm db:deploy first.");
    if (await this.staff.ownerExists()) throw new ConflictError("OWNER_EXISTS", "An owner already exists. There can be only one.");

    const owner = new StaffMember({
      id: this.ids.newId(),
      name,
      email,
      passwordHash: await this.hasher.hash(input.password),
      roleId: ownerRole.id,
      status: "active",
      mustChangePassword: false,
      twoFactorEnabled: false,
      twoFactorSecret: null,
      twoFactorPendingSecret: null,
      twoFactorLastStep: null,
      accessEndsAt: null,
      lastSignInAt: null,
      dashboardLanguage: "ar",
      failedSignInCount: 0,
      lockedUntil: null,
      lockCount: 0,
      removedAt: null,
    });
    await this.staff.create(owner, null);
    await this.audit.record({ actorId: null, action: "owner_created", entityType: "app_user", entityId: owner.id, details: { at: this.clock.now().toISOString() } });
    return { id: owner.id };
  }
}
