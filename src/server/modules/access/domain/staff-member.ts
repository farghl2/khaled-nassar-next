/**
 * A staff account and the rules for signing in with it (spec 01 §3.1).
 * Persistence is the repository's job; this class only decides.
 */
export type StaffStatus = "active" | "suspended" | "expired";
export type SignInStep = "change_password" | "setup_two_factor" | "verify_two_factor";

export type StaffMemberProps = {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  roleId: string;
  status: StaffStatus;
  mustChangePassword: boolean;
  twoFactorEnabled: boolean;
  /** Sealed (encrypted) TOTP secrets: the domain never sees them in plain text. */
  twoFactorSecret: Uint8Array | null;
  twoFactorPendingSecret: Uint8Array | null;
  /** Time step of the last accepted code, so the same code can't be used twice. */
  twoFactorLastStep: number | null;
  accessEndsAt: Date | null;
  lastSignInAt: Date | null;
  dashboardLanguage: "ar" | "en";
  failedSignInCount: number;
  lockedUntil: Date | null;
  lockCount: number;
  removedAt: Date | null;
  createdAt?: Date;
};

export const LOCK_RULES = {
  failuresBeforeLock: 5,
  firstLockMs: 15 * 60_000,
  longestLockMs: 24 * 60 * 60_000,
} as const;

export class StaffMember {
  constructor(public props: StaffMemberProps) {}

  get id(): string {
    return this.props.id;
  }

  isActive(now: Date): boolean {
    const { status, removedAt, accessEndsAt } = this.props;
    return status === "active" && removedAt === null && (accessEndsAt === null || accessEndsAt > now);
  }

  isLocked(now: Date): boolean {
    return this.props.lockedUntil !== null && this.props.lockedUntil > now;
  }

  lockSecondsLeft(now: Date): number {
    if (!this.isLocked(now)) return 0;
    return Math.ceil((this.props.lockedUntil!.getTime() - now.getTime()) / 1000);
  }

  /** A wrong password. The fifth in a row locks the account; each later lock lasts twice as long. */
  recordFailedSignIn(now: Date): { locked: boolean } {
    this.props.failedSignInCount += 1;
    if (this.props.failedSignInCount < LOCK_RULES.failuresBeforeLock) return { locked: false };
    const lockMs = Math.min(LOCK_RULES.firstLockMs * 2 ** this.props.lockCount, LOCK_RULES.longestLockMs);
    this.props.lockedUntil = new Date(now.getTime() + lockMs);
    this.props.lockCount += 1;
    this.props.failedSignInCount = 0;
    return { locked: true };
  }

  recordPasswordAccepted(): void {
    this.props.failedSignInCount = 0;
    this.props.lockCount = 0;
    this.props.lockedUntil = null;
  }

  changePassword(passwordHash: string): void {
    this.props.passwordHash = passwordHash;
    this.props.mustChangePassword = false;
  }

  changeDashboardLanguage(language: "ar" | "en"): void {
    this.props.dashboardLanguage = language;
  }

  /** A new secret waits here until the person proves their app works by entering a code. */
  startTwoFactorSetup(sealedSecret: Uint8Array): void {
    this.props.twoFactorPendingSecret = sealedSecret;
  }

  confirmTwoFactor(timeStep: number): void {
    if (!this.props.twoFactorPendingSecret) throw new Error("No pending two-step secret to confirm");
    this.props.twoFactorSecret = this.props.twoFactorPendingSecret;
    this.props.twoFactorPendingSecret = null;
    this.props.twoFactorEnabled = true;
    this.props.twoFactorLastStep = timeStep;
  }

  recordTwoFactorStep(timeStep: number): void {
    this.props.twoFactorLastStep = timeStep;
  }

  recordSignInFinished(now: Date): void {
    this.props.lastSignInAt = now;
  }

  nextSignInStep(): SignInStep {
    if (this.props.mustChangePassword) return "change_password";
    if (!this.props.twoFactorEnabled) return "setup_two_factor";
    return "verify_two_factor";
  }

  updateDetails(input: { name?: string; roleId?: string; accessEndsAt?: Date | null }, now: Date): void {
    if (input.name !== undefined) this.props.name = input.name;
    if (input.roleId !== undefined) this.props.roleId = input.roleId;
    if (input.accessEndsAt !== undefined) {
      this.props.accessEndsAt = input.accessEndsAt;
      if (this.props.status === "expired" && (input.accessEndsAt === null || input.accessEndsAt > now)) {
        this.props.status = "active";
      }
    }
  }

  resetPassword(passwordHash: string): void {
    this.props.passwordHash = passwordHash;
    this.props.mustChangePassword = true;
    this.props.failedSignInCount = 0;
    this.props.lockCount = 0;
    this.props.lockedUntil = null;
  }

  resetTwoFactor(): void {
    this.props.twoFactorEnabled = false;
    this.props.twoFactorSecret = null;
    this.props.twoFactorPendingSecret = null;
    this.props.twoFactorLastStep = null;
  }

  suspend(): void {
    this.props.status = "suspended";
  }

  reactivate(): void {
    this.props.status = "active";
  }

  remove(now: Date): void {
    this.props.status = "suspended";
    this.props.removedAt = now;
  }
}
