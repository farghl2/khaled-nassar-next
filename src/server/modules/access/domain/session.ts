/**
 * A signed-in device (spec 01 §3.3). A partial session exists between the password and the end of
 * sign-in (2FA, first password change); a full session is a finished sign-in.
 */
export type SessionLevel = "partial" | "full";

export type SessionProps = {
  id: string;
  userId: string;
  tokenHash: string;
  level: SessionLevel;
  device: string | null;
  country: string | null;
  createdAt: Date;
  expiresAt: Date;
  lastSeenAt: Date;
  revokedAt: Date | null;
  failedCodeCount: number;
};

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

export const SESSION_RULES = {
  partialLifetimeMs: 10 * MINUTE,
  fullLifetimeMs: 30 * DAY,
  idleLimitMs: 7 * DAY,
  touchEveryMs: 5 * MINUTE,
  wrongCodesBeforeRevoke: 5,
} as const;

export class Session {
  constructor(public props: SessionProps) {}

  static startPartial(
    start: Pick<SessionProps, "id" | "userId" | "tokenHash" | "device" | "country">,
    now: Date,
  ): Session {
    return new Session({
      ...start,
      level: "partial",
      createdAt: now,
      expiresAt: new Date(now.getTime() + SESSION_RULES.partialLifetimeMs),
      lastSeenAt: now,
      revokedAt: null,
      failedCodeCount: 0,
    });
  }

  get id(): string {
    return this.props.id;
  }

  isActive(now: Date): boolean {
    const { revokedAt, expiresAt, level, lastSeenAt } = this.props;
    if (revokedAt !== null || now >= expiresAt) return false;
    return level === "partial" || now.getTime() - lastSeenAt.getTime() < SESSION_RULES.idleLimitMs;
  }

  upgradeToFull(now: Date): void {
    this.props.level = "full";
    this.props.expiresAt = new Date(now.getTime() + SESSION_RULES.fullLifetimeMs);
    this.props.lastSeenAt = now;
  }

  /** Marks the session as used. Returns true when last-seen changed and needs saving. */
  touch(now: Date): boolean {
    if (now.getTime() - this.props.lastSeenAt.getTime() < SESSION_RULES.touchEveryMs) return false;
    this.props.lastSeenAt = now;
    return true;
  }

  /** A wrong 2FA code. The fifth ends the session, so the person must enter the password again. */
  recordWrongCode(now: Date): { revoked: boolean } {
    this.props.failedCodeCount += 1;
    if (this.props.failedCodeCount < SESSION_RULES.wrongCodesBeforeRevoke) return { revoked: false };
    this.revoke(now);
    return { revoked: true };
  }

  revoke(now: Date): void {
    this.props.revokedAt ??= now;
  }
}
