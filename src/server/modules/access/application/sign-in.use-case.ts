import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import type { ClockPort } from "@/server/platform/clock/clock.port";
import { RateLimitedError } from "@/server/platform/errors/application-errors";
import type { IdGenerator } from "@/server/platform/ids/id-generator.port";
import type { RateLimiter } from "@/server/platform/rate-limit/rate-limiter.port";
import { AccountLockedError, AccountNotActiveError, InvalidCredentialsError } from "../domain/access-errors";
import { Session } from "../domain/session";
import type { SignInStep } from "../domain/staff-member";
import type { ClientInfo } from "./client-info";
import { describeDevice } from "./device-label";
import type { PasswordHasher } from "./ports/password-hasher.port";
import type { SessionRepository } from "./ports/session-repository.port";
import type { StaffRepository } from "./ports/staff-repository.port";
import type { TokenGenerator } from "./ports/token-generator.port";

export type SignInInput = { email: string; password: string; client: ClientInfo };
export type SignInResult = { token: string; next: SignInStep };

/** Attempts from one address per minute. Account locks stop guessing one account; this stops spraying many. */
export const SIGN_IN_RATE_LIMIT = { limit: 20, windowSeconds: 60 } as const;

/**
 * First step of signing in (spec 01 §4): checks the password and starts a partial session.
 * Sign-in finishes with a password change, 2FA set-up or a 2FA code, depending on `next`.
 */
export class SignIn {
  private dummyHash: Promise<string> | undefined;

  constructor(
    private readonly staff: StaffRepository,
    private readonly sessions: SessionRepository,
    private readonly hasher: PasswordHasher,
    private readonly tokens: TokenGenerator,
    private readonly rateLimiter: RateLimiter,
    private readonly audit: AuditLog,
    private readonly ids: IdGenerator,
    private readonly clock: ClockPort,
  ) {}

  async execute({ email, password, client }: SignInInput): Promise<SignInResult> {
    const ipKey = client.ipAddress ? this.tokens.hash(client.ipAddress) : "unknown";
    const limit = await this.rateLimiter.hit(`sign-in:ip:${ipKey}`, SIGN_IN_RATE_LIMIT);
    if (!limit.allowed) throw new RateLimitedError(limit.retryAfterSeconds);

    const now = this.clock.now();
    const member = await this.staff.findByEmail(email.trim().toLowerCase());
    if (!member) {
      // Same work as a real check, so the response time doesn't reveal which emails exist.
      await this.hasher.verify(await this.getDummyHash(), password);
      throw new InvalidCredentialsError();
    }
    if (member.isLocked(now)) throw new AccountLockedError(member.lockSecondsLeft(now));

    if (!(await this.hasher.verify(member.props.passwordHash, password))) {
      const { locked } = member.recordFailedSignIn(now);
      await this.staff.save(member);
      await this.audit.record({ actorId: member.id, action: "sign_in_failed", entityType: "app_user", entityId: member.id });
      if (locked) {
        await this.audit.record({ actorId: member.id, action: "account_locked", entityType: "app_user", entityId: member.id, details: { until: member.props.lockedUntil?.toISOString() } });
        throw new AccountLockedError(member.lockSecondsLeft(now));
      }
      throw new InvalidCredentialsError();
    }

    if (!member.isActive(now)) throw new AccountNotActiveError();

    member.recordPasswordAccepted();
    await this.staff.save(member);

    const token = this.tokens.newToken();
    await this.sessions.create(
      Session.startPartial(
        { id: this.ids.newId(), userId: member.id, tokenHash: this.tokens.hash(token), device: describeDevice(client.userAgent), country: client.country },
        now,
      ),
    );
    return { token, next: member.nextSignInStep() };
  }

  private getDummyHash(): Promise<string> {
    this.dummyHash ??= this.hasher.hash("not-a-real-password-used-for-equal-timing");
    return this.dummyHash;
  }
}
