import { generateSecret, generateURI, verify } from "otplib";
import type { TotpService } from "../application/ports/totp-service.port";

const ISSUER = "Khaled Nassar";
const STEP_SECONDS = 30;

/** RFC 6238 codes through otplib: SHA-1, 6 digits, 30 s, one step of drift either side. */
export class OtplibTotpService implements TotpService {
  newSecret(): string {
    return generateSecret();
  }

  otpauthUrl(secret: string, accountLabel: string): string {
    return generateURI({ issuer: ISSUER, label: accountLabel, secret });
  }

  async verify(secret: string, code: string, now: Date, afterTimeStep: number | null) {
    if (!/^\d{6}$/.test(code)) return { valid: false as const };
    const result = await verify({
      secret,
      token: code,
      epoch: Math.floor(now.getTime() / 1000),
      epochTolerance: STEP_SECONDS,
      ...(afterTimeStep === null ? {} : { afterTimeStep }),
    });
    // TOTP results carry the matched time step; HOTP results (never used here) don't.
    return result.valid && "timeStep" in result && typeof result.timeStep === "number"
      ? { valid: true as const, timeStep: result.timeStep }
      : { valid: false as const };
  }
}
