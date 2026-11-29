import type { TotpService } from "../../ports/totp-service.port";

/** The code for time step N is "N" padded to 6 digits; the current step comes from the test. */
export class FakeTotp implements TotpService {
  currentStep = 100;
  private secrets = 0;

  newSecret(): string {
    return `SECRET${++this.secrets}`;
  }

  otpauthUrl(secret: string, accountLabel: string): string {
    return `otpauth://totp/Khaled%20Nassar:${encodeURIComponent(accountLabel)}?secret=${secret}`;
  }

  codeFor(step = this.currentStep): string {
    return String(step).padStart(6, "0");
  }

  async verify(_secret: string, code: string, _now: Date, afterTimeStep: number | null) {
    const step = Number(code);
    const nearNow = Math.abs(step - this.currentStep) <= 1;
    const fresh = afterTimeStep === null || step > afterTimeStep;
    return nearNow && fresh ? { valid: true as const, timeStep: step } : { valid: false as const };
  }
}
