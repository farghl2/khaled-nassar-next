import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import type { ClockPort } from "@/server/platform/clock/clock.port";
import { InvalidCredentialsError, WeakPasswordError, WrongSignInStepError } from "../domain/access-errors";
import { checkPassword } from "../domain/password-policy";
import type { SignInStep } from "../domain/staff-member";
import type { PasswordHasher } from "./ports/password-hasher.port";
import type { SessionRepository } from "./ports/session-repository.port";
import type { StaffRepository } from "./ports/staff-repository.port";
import type { SessionLoader } from "./session-loader";

export type ChangePasswordInput = { token: string | null; currentPassword?: string; newPassword: string };

/**
 * Sets a new password: at first sign-in (required, no current password) or later from "My account"
 * (current password needed). Every other device of the person is signed out.
 */
export class ChangePassword {
  constructor(
    private readonly loader: SessionLoader,
    private readonly staff: StaffRepository,
    private readonly sessions: SessionRepository,
    private readonly hasher: PasswordHasher,
    private readonly audit: AuditLog,
    private readonly clock: ClockPort,
  ) {}

  async execute({ token, currentPassword, newPassword }: ChangePasswordInput): Promise<{ next: SignInStep | "done" }> {
    const { session, member } = await this.loader.load(token, { allowPartial: true });
    const firstSignIn = session.props.level === "partial";

    if (firstSignIn && !member.props.mustChangePassword) throw new WrongSignInStepError("Finish signing in first");
    if (!firstSignIn && !(currentPassword && (await this.hasher.verify(member.props.passwordHash, currentPassword)))) {
      throw new InvalidCredentialsError();
    }

    const problems = checkPassword(newPassword, member.props.email);
    if (problems.length) throw new WeakPasswordError("newPassword", problems);

    member.changePassword(await this.hasher.hash(newPassword));
    await this.staff.save(member);
    await this.sessions.revokeAllForUser(member.id, this.clock.now(), session.id);
    await this.audit.record({ actorId: member.id, action: "password_changed", entityType: "app_user", entityId: member.id });

    return { next: firstSignIn ? member.nextSignInStep() : "done" };
  }
}
