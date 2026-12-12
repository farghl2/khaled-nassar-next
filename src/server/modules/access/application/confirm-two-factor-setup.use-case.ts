import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import type { ClockPort } from "@/server/platform/clock/clock.port";
import { WrongSignInStepError } from "../domain/access-errors";
import { generateBackupCodes, normalizeBackupCode } from "../domain/backup-codes";
import type { BackupCodeRepository } from "./ports/backup-code-repository.port";
import type { KeyedHasher } from "./ports/keyed-hasher.port";
import type { SecretBox } from "@/server/platform/crypto/secret-box.port";
import type { SessionRepository } from "./ports/session-repository.port";
import type { StaffRepository } from "./ports/staff-repository.port";
import type { TotpService } from "./ports/totp-service.port";
import type { SessionLoader } from "./session-loader";
import { refuseWrongCode } from "./two-factor-codes";

/**
 * The person enters a code from their app: 2FA turns on, ten backup codes are shown once,
 * and a sign-in in progress becomes a full session.
 */
export class ConfirmTwoFactorSetup {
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

  async execute({ token, code }: { token: string | null; code: string }): Promise<{ backupCodes: string[] }> {
    const { session, member } = await this.loader.load(token, { allowPartial: true });
    const pending = member.props.twoFactorPendingSecret;
    if (member.props.twoFactorEnabled || !pending) throw new WrongSignInStepError("Start two-step set-up first");

    const now = this.clock.now();
    const result = await this.totp.verify(this.secretBox.open(pending), code.trim(), now, null);
    if (!result.valid) return refuseWrongCode(session, this.sessions, now);

    member.confirmTwoFactor(result.timeStep);
    const finishesSignIn = session.props.level === "partial";
    if (finishesSignIn) member.recordSignInFinished(now);
    await this.staff.save(member);

    const backupCodes = generateBackupCodes();
    await this.backupCodes.replaceForUser(member.id, backupCodes.map((plain) => this.codeHasher.hash(normalizeBackupCode(plain))));

    if (finishesSignIn) session.upgradeToFull(now);
    await this.sessions.save(session);

    await this.audit.record({ actorId: member.id, action: "two_factor_enabled", entityType: "app_user", entityId: member.id });
    if (finishesSignIn) {
      await this.audit.record({ actorId: member.id, action: "sign_in", entityType: "app_user", entityId: member.id, details: { method: "authenticator" } });
    }
    return { backupCodes };
  }
}
