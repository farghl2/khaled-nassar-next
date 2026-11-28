import { InMemoryRateLimiter, MovableClock, RecordingAuditLog, SequentialIds } from "@/server/platform/testing/fakes";
import { AccountLockedError, AccountNotActiveError, InvalidCredentialsError } from "../../domain/access-errors";
import { RateLimitedError } from "@/server/platform/errors/application-errors";
import { SignIn } from "../sign-in.use-case";
import { FakePasswordHasher } from "./fakes/fake-password-hasher";
import { InMemorySessionRepository } from "./fakes/in-memory-session-repository";
import { InMemoryStaffRepository } from "./fakes/in-memory-staff-repository";
import { SequentialTokens } from "./fakes/sequential-tokens";
import { NOW, PHONE, WRITER_ROLE, staffMember } from "./fixtures";

function setUp(member = staffMember()) {
  const clock = new MovableClock(NOW);
  const staff = new InMemoryStaffRepository().addRole(WRITER_ROLE).add(member);
  const sessions = new InMemorySessionRepository();
  const hasher = new FakePasswordHasher();
  const audit = new RecordingAuditLog();
  const signIn = new SignIn(staff, sessions, hasher, new SequentialTokens(), new InMemoryRateLimiter(clock), audit, new SequentialIds(), clock);
  return { signIn, staff, sessions, hasher, audit, clock };
}

const attempt = (password: string, email = "sara@example.com") => ({ email, password, client: PHONE });

describe("SignIn (A-AUTH-01, F-J01)", () => {
  it("starts a partial session and says what comes next", async () => {
    const { signIn, sessions } = setUp();

    const result = await signIn.execute(attempt("Correct-Horse-9"));

    expect(result.next).toBe("verify_two_factor");
    expect(result.token).toBe("token-1");
    const session = sessions.only();
    expect(session.props.level).toBe("partial");
    expect(session.props.tokenHash).toBe("sha256(token-1)");
    expect(session.props.device).toBe("Safari on iPhone");
    expect(session.props.country).toBe("KW");
  });

  it("finds the account whatever the case of the email", async () => {
    const { signIn } = setUp();
    await expect(signIn.execute(attempt("Correct-Horse-9", "  Sara@Example.COM "))).resolves.toMatchObject({ next: "verify_two_factor" });
  });

  it("asks a new member to change the password first", async () => {
    const { signIn } = setUp(staffMember({ mustChangePassword: true, twoFactorEnabled: false }));
    expect((await signIn.execute(attempt("Correct-Horse-9"))).next).toBe("change_password");
  });

  it("gives the same error for a wrong password and an unknown email, after the same work", async () => {
    const wrong = setUp();
    await expect(wrong.signIn.execute(attempt("wrong-password"))).rejects.toThrow(InvalidCredentialsError);

    const unknown = setUp();
    await expect(unknown.signIn.execute(attempt("Correct-Horse-9", "nobody@example.com"))).rejects.toThrow(InvalidCredentialsError);

    expect(wrong.hasher.verifications).toBe(1);
    expect(unknown.hasher.verifications).toBe(1);
  });

  it("records a wrong password and locks the account on the fifth", async () => {
    const { signIn, staff, audit } = setUp();
    for (let i = 0; i < 4; i++) await expect(signIn.execute(attempt("wrong"))).rejects.toThrow(InvalidCredentialsError);
    await expect(signIn.execute(attempt("wrong"))).rejects.toThrow(AccountLockedError);

    expect((await staff.findById("user-sara"))?.isLocked(NOW)).toBe(true);
    expect(audit.actions()).toEqual([...Array(5).fill("sign_in_failed"), "account_locked"]);
  });

  it("refuses even the right password while locked, and says how long", async () => {
    const { signIn } = setUp(staffMember({ lockedUntil: new Date(NOW.getTime() + 600_000) }));
    const error = await signIn.execute(attempt("Correct-Horse-9")).catch((thrown) => thrown);
    expect(error).toBeInstanceOf(AccountLockedError);
    expect(error.retryAfterSeconds).toBe(600);
  });

  it("only says an account is suspended after the right password", async () => {
    const suspended = setUp(staffMember({ status: "suspended" }));
    await expect(suspended.signIn.execute(attempt("wrong"))).rejects.toThrow(InvalidCredentialsError);
    await expect(suspended.signIn.execute(attempt("Correct-Horse-9"))).rejects.toThrow(AccountNotActiveError);
    expect(suspended.sessions.sessions.size).toBe(0);
  });

  it("forgets earlier failures after the right password", async () => {
    const { signIn, staff } = setUp(staffMember({ failedSignInCount: 3 }));
    await signIn.execute(attempt("Correct-Horse-9"));
    expect((await staff.findById("user-sara"))?.props.failedSignInCount).toBe(0);
  });

  it("limits attempts from one address to 20 a minute", async () => {
    const { signIn } = setUp();
    for (let i = 0; i < 20; i++) await signIn.execute(attempt("Correct-Horse-9"));
    await expect(signIn.execute(attempt("Correct-Horse-9"))).rejects.toThrow(RateLimitedError);
  });

  it("never writes the password into the audit log", async () => {
    const { signIn, audit } = setUp();
    await signIn.execute(attempt("wrong")).catch(() => undefined);
    expect(JSON.stringify(audit.entries)).not.toContain("wrong");
  });
});
