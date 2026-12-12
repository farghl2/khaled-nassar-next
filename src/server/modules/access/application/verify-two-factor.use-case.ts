import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import type { ClockPort } from "@/server/platform/clock/clock.port";
import { WrongSignInStepError } from "../domain/access-errors";
import { normalizeBackupCode } from "../domain/backup-codes";
import type { BackupCodeRepository } from "./ports/backup-code-repository.port";
import type { KeyedHasher } from "./ports/keyed-hasher.port";
import type { SecretBox } from "@/server/platform/crypto/secret-box.port";
import type { SessionRepository } from "./ports/session-repository.port";
import type { StaffRepository } from "./ports/staff-repository.port";
import type { TotpService } from "./ports/totp-service.port";
import type { SessionLoader } from "./session-loader";
import { refuseWrongCode } from "./two-factor-codes";

export type VerifyTwoFactorInput = { token: string | null; code?: string; backupCode?: string };

/** Last step of signing in (F-J01): a code from the app, or a one-time backup code if the phone is lost. */
export class VerifyTwoFactor {
  constructor(
    private readonly loader: SessionLoader,
    private readonly staff: StaffRepository,
    private readonly sessions: SessionRepository,
    private readonly totp: TotpService,
    private readonly secretBox: SecretBox,
    private readonly backupCodes: BackupCodeRepository,
    private readonly codeHasher: KeyedHasher,
    private readonly audit: AuditLog,
    private readonly clock: ClockPort,
  ) {}

  async execute({ token, code, backupCode }: VerifyTwoFactorInput): Promise<{ next: "done" }> {
    const { session, member } = await this.loader.load(token, { allowPartial: true });
    if (session.props.level !== "partial") throw new WrongSignInStepError("You are already signed in");
    if (member.nextSignInStep() !== "verify_two_factor" || !member.props.twoFactorSecret) {
      throw new WrongSignInStepError("Finish the earlier sign-in step first");
    }

    const now = this.clock.now();
    let method: "authenticator" | "backup_code";
    if (backupCode) {
      const used = await this.backupCodes.useCode(member.id, this.codeHasher.hash(normalizeBackupCode(backupCode)), now);
      if (!used) return refuseWrongCode(session, this.sessions, now);
      method = "backup_code";
    } else {
      const secret = this.secretBox.open(member.props.twoFactorSecret);
      const result = await this.totp.verify(secret, (code ?? "").trim(), now, member.props.twoFactorLastStep);
      if (!result.valid) return refuseWrongCode(session, this.sessions, now);
      member.recordTwoFactorStep(result.timeStep);
      method = "authenticator";
    }

    member.recordSignInFinished(now);
    await this.staff.save(member);
    session.upgradeToFull(now);
    await this.sessions.save(session);
    await this.audit.record({ actorId: member.id, action: "sign_in", entityType: "app_user", entityId: member.id, details: { method } });
    return { next: "done" };
  }
}
