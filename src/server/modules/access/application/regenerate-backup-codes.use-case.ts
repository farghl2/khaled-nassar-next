import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import { InvalidTwoFactorCodeError } from "../domain/access-errors";
import { generateBackupCodes } from "../domain/backup-codes";
import type { BackupCodeRepository } from "./ports/backup-code-repository.port";
import type { KeyedHasher } from "./ports/keyed-hasher.port";
import type { SecretBox } from "@/server/platform/crypto/secret-box.port";
import type { StaffRepository } from "./ports/staff-repository.port";
import type { TotpService } from "./ports/totp-service.port";
import type { SessionLoader } from "./session-loader";

/** Issues 10 fresh backup codes after verifying a current TOTP code (spec 01 §4). */
export class RegenerateBackupCodes {
  constructor(
    private readonly loader: SessionLoader,
    private readonly staff: StaffRepository,
    private readonly totp: TotpService,
    private readonly secretBox: SecretBox,
    private readonly backupCodes: BackupCodeRepository,
    private readonly codeHasher: KeyedHasher,
    private readonly audit: AuditLog,
  ) {}

  async execute(input: { token: string | null; code: string }): Promise<{ backupCodes: string[] }> {
    const { member, now } = await this.loader.load(input.token);
    if (!member.props.twoFactorEnabled || !member.props.twoFactorSecret) {
      throw new InvalidTwoFactorCodeError();
    }

    const secret = this.secretBox.open(member.props.twoFactorSecret);
    const result = await this.totp.verify(secret, input.code, now, member.props.twoFactorLastStep);
    if (!result.valid) {
      throw new InvalidTwoFactorCodeError();
    }

    member.recordTwoFactorStep(result.timeStep);
    await this.staff.save(member);

    const codes = generateBackupCodes();
    await this.backupCodes.replaceForUser(
      member.id,
      codes.map((c) => this.codeHasher.hash(c)),
    );
    await this.audit.record({
      actorId: member.id,
      action: "backup_codes_regenerated",
      entityType: "app_user",
      entityId: member.id,
    });

    return { backupCodes: codes };
  }
}
