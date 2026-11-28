/** Time-based one-time codes (TOTP, RFC 6238): 6 digits, 30-second steps. */
export interface TotpService {
  newSecret(): string;
  /** The otpauth:// link authenticator apps read from the QR code. */
  otpauthUrl(secret: string, accountLabel: string): string;
  /**
   * Checks a code at `now`, accepting one step either side for clock drift.
   * Codes from `afterTimeStep` or earlier are refused, so a code can't be used twice.
   */
  verify(secret: string, code: string, now: Date, afterTimeStep: number | null): Promise<{ valid: true; timeStep: number } | { valid: false }>;
}
