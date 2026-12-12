import { WrongSignInStepError } from "../domain/access-errors";
import type { SecretBox } from "@/server/platform/crypto/secret-box.port";
import type { StaffRepository } from "./ports/staff-repository.port";
import type { TotpService } from "./ports/totp-service.port";
import type { SessionLoader } from "./session-loader";

/** Makes a new TOTP secret for the authenticator app. It stays pending until a code confirms it. */
export class StartTwoFactorSetup {
  constructor(
    private readonly loader: SessionLoader,
    private readonly staff: StaffRepository,
    private readonly totp: TotpService,
    private readonly secretBox: SecretBox,
  ) {}

  async execute({ token }: { token: string | null }): Promise<{ secret: string; otpauthUrl: string }> {
    const { member } = await this.loader.load(token, { allowPartial: true });
    if (member.props.twoFactorEnabled) throw new WrongSignInStepError("Two-step verification is already on");
    if (member.props.mustChangePassword) throw new WrongSignInStepError("Choose a new password first");

    const secret = this.totp.newSecret();
    member.startTwoFactorSetup(this.secretBox.seal(secret));
    await this.staff.save(member);
    return { secret, otpauthUrl: this.totp.otpauthUrl(secret, member.props.email) };
  }
}
