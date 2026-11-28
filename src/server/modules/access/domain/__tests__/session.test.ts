import { Session, SESSION_RULES } from "../session";

const NOW = new Date("2026-11-28T10:00:00Z");
const after = (ms: number) => new Date(NOW.getTime() + ms);
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

describe("Session rules (spec 01 §3.3, decided §2.2)", () => {
  it("gives a partial session 10 minutes", () => {
    const session = Session.startPartial({ id: "s1", userId: "u1", tokenHash: "h", device: null, country: null }, NOW);
    expect(session.isActive(after(10 * MINUTE - 1))).toBe(true);
    expect(session.isActive(after(10 * MINUTE))).toBe(false);
  });

  it("gives a full session 30 days when it is used", () => {
    const session = Session.startPartial({ id: "s1", userId: "u1", tokenHash: "h", device: null, country: null }, NOW);
    session.upgradeToFull(NOW);
    for (let day = 6; day < 30; day += 6) session.touch(after(day * DAY));
    expect(session.isActive(after(30 * DAY - 1))).toBe(true);
    expect(session.isActive(after(30 * DAY))).toBe(false);
  });

  it("ends a full session after 7 days without use", () => {
    const session = Session.startPartial({ id: "s1", userId: "u1", tokenHash: "h", device: null, country: null }, NOW);
    session.upgradeToFull(NOW);
    expect(session.isActive(after(7 * DAY - 1))).toBe(true);
    expect(session.isActive(after(7 * DAY))).toBe(false);
  });

  it("is never active once revoked", () => {
    const session = Session.startPartial({ id: "s1", userId: "u1", tokenHash: "h", device: null, country: null }, NOW);
    session.revoke(NOW);
    expect(session.isActive(NOW)).toBe(false);
  });

  it("updates last seen at most every 5 minutes", () => {
    const session = Session.startPartial({ id: "s1", userId: "u1", tokenHash: "h", device: null, country: null }, NOW);
    session.upgradeToFull(NOW);
    expect(session.touch(after(4 * MINUTE))).toBe(false);
    expect(session.touch(after(5 * MINUTE))).toBe(true);
    expect(session.props.lastSeenAt).toEqual(after(5 * MINUTE));
  });

  it("publishes its rules for the cookie lifetime", () => {
    expect(SESSION_RULES.fullLifetimeMs).toBe(30 * DAY);
    expect(SESSION_RULES.partialLifetimeMs).toBe(10 * MINUTE);
  });
});

describe("Session: wrong 2FA codes", () => {
  const start = () => Session.startPartial({ id: "s1", userId: "u1", tokenHash: "h", device: null, country: null }, NOW);

  it("allows four wrong codes", () => {
    const session = start();
    for (let i = 0; i < 4; i++) expect(session.recordWrongCode(NOW)).toEqual({ revoked: false });
    expect(session.isActive(NOW)).toBe(true);
  });

  it("ends the session on the fifth", () => {
    const session = start();
    for (let i = 0; i < 4; i++) session.recordWrongCode(NOW);
    expect(session.recordWrongCode(NOW)).toEqual({ revoked: true });
    expect(session.isActive(NOW)).toBe(false);
  });
});
