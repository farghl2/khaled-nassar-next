import { StaffMember, type StaffMemberProps } from "../staff-member";

const NOW = new Date("2026-11-28T10:00:00Z");
const minutes = (n: number) => new Date(NOW.getTime() + n * 60_000);

const member = (overrides: Partial<StaffMemberProps> = {}) =>
  new StaffMember({
    id: "0193f2d0-0000-7000-8000-000000000001",
    name: "Sara",
    email: "sara@example.com",
    passwordHash: "hash",
    roleId: "role-writer",
    status: "active",
    mustChangePassword: false,
    twoFactorEnabled: true,
    accessEndsAt: null,
    lastSignInAt: null,
    dashboardLanguage: "ar",
    failedSignInCount: 0,
    lockedUntil: null,
    lockCount: 0,
    removedAt: null,
    ...overrides,
  });

describe("StaffMember: lock after wrong passwords (A-AUTH-01)", () => {
  it("doesn't lock after four wrong passwords", () => {
    const sara = member();
    for (let i = 0; i < 4; i++) sara.recordFailedSignIn(NOW);
    expect(sara.isLocked(NOW)).toBe(false);
  });

  it("locks for 15 minutes on the fifth", () => {
    const sara = member();
    let result = { locked: false };
    for (let i = 0; i < 5; i++) result = sara.recordFailedSignIn(NOW);
    expect(result.locked).toBe(true);
    expect(sara.isLocked(minutes(14))).toBe(true);
    expect(sara.isLocked(minutes(15))).toBe(false);
  });

  it("doubles the lock each time, up to 24 hours", () => {
    const lockFor = (lockCount: number) => {
      const sara = member({ lockCount });
      for (let i = 0; i < 5; i++) sara.recordFailedSignIn(NOW);
      return (sara.props.lockedUntil!.getTime() - NOW.getTime()) / 60_000;
    };
    expect(lockFor(1)).toBe(30);
    expect(lockFor(2)).toBe(60);
    expect(lockFor(20)).toBe(24 * 60);
  });

  it("starts counting again after a lock", () => {
    const sara = member();
    for (let i = 0; i < 5; i++) sara.recordFailedSignIn(NOW);
    expect(sara.props.failedSignInCount).toBe(0);
  });

  it("forgets failures and locks after a correct sign-in", () => {
    const sara = member({ failedSignInCount: 3, lockCount: 2 });
    sara.recordPasswordAccepted();
    expect(sara.props.failedSignInCount).toBe(0);
    expect(sara.props.lockCount).toBe(0);
  });

  it("says how many seconds are left on a lock", () => {
    const sara = member({ lockedUntil: minutes(10) });
    expect(sara.lockSecondsLeft(NOW)).toBe(600);
  });
});

describe("StaffMember: who may sign in", () => {
  it("lets an active member in", () => {
    expect(member().isActive(NOW)).toBe(true);
  });

  it.each([
    ["suspended", { status: "suspended" as const }],
    ["expired", { status: "expired" as const }],
    ["removed", { status: "suspended" as const, removedAt: NOW }],
    ["past their end date", { accessEndsAt: minutes(-1) }],
  ])("keeps a member out when %s", (_, overrides) => {
    expect(member(overrides).isActive(NOW)).toBe(false);
  });
});

describe("StaffMember: next sign-in step", () => {
  it("asks for a new password first when one is required", () => {
    expect(member({ mustChangePassword: true, twoFactorEnabled: false }).nextSignInStep()).toBe("change_password");
  });

  it("then asks to set up two-step verification", () => {
    expect(member({ twoFactorEnabled: false }).nextSignInStep()).toBe("setup_two_factor");
  });

  it("otherwise asks for the code", () => {
    expect(member().nextSignInStep()).toBe("verify_two_factor");
  });
});
