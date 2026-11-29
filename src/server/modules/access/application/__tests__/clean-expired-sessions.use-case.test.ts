import { describe, expect, it } from "vitest";
import { InMemoryRateLimiter, MovableClock } from "@/server/platform/testing/fakes";
import { Session } from "../../domain/session";
import { CleanExpiredSessions } from "../clean-expired-sessions.use-case";
import { InMemorySessionRepository } from "./fakes/in-memory-session-repository";
import { NOW } from "./fixtures";

const DAY = 24 * 60 * 60_000;

describe("CleanExpiredSessions", () => {
  it("deletes partial sessions older than 1 day, revoked/expired full sessions older than 180 days, and old rate limits", async () => {
    const clock = new MovableClock(NOW);
    const sessions = new InMemorySessionRepository();
    const rateLimiter = new InMemoryRateLimiter(clock);

    // 1. Old partial session (> 1 day old) -> deleted
    const oldPartial = Session.startPartial(
      { id: "p-old", userId: "u1", tokenHash: "hp1", device: null, country: null },
      new Date(NOW.getTime() - 2 * DAY),
    );
    // 2. Recent partial session (< 1 day old) -> kept
    const recentPartial = Session.startPartial(
      { id: "p-new", userId: "u1", tokenHash: "hp2", device: null, country: null },
      new Date(NOW.getTime() - 12 * 60 * 60_000),
    );
    // 3. Full session revoked > 180 days ago -> deleted
    const oldRevokedFull = Session.startPartial(
      { id: "f-rev-old", userId: "u1", tokenHash: "hf1", device: null, country: null },
      new Date(NOW.getTime() - 200 * DAY),
    );
    oldRevokedFull.upgradeToFull(new Date(NOW.getTime() - 200 * DAY));
    oldRevokedFull.revoke(new Date(NOW.getTime() - 181 * DAY));

    // 4. Full session expired > 180 days ago -> deleted
    const oldExpiredFull = Session.startPartial(
      { id: "f-exp-old", userId: "u1", tokenHash: "hf2", device: null, country: null },
      new Date(NOW.getTime() - 220 * DAY),
    );
    oldExpiredFull.upgradeToFull(new Date(NOW.getTime() - 220 * DAY));

    // 5. Full session revoked 10 days ago -> kept
    const recentRevokedFull = Session.startPartial(
      { id: "f-rev-new", userId: "u1", tokenHash: "hf3", device: null, country: null },
      new Date(NOW.getTime() - 20 * DAY),
    );
    recentRevokedFull.upgradeToFull(new Date(NOW.getTime() - 20 * DAY));
    recentRevokedFull.revoke(new Date(NOW.getTime() - 10 * DAY));

    // 6. Active full session -> kept
    const activeFull = Session.startPartial(
      { id: "f-active", userId: "u1", tokenHash: "hf4", device: null, country: null },
      NOW,
    );
    activeFull.upgradeToFull(NOW);

    for (const s of [oldPartial, recentPartial, oldRevokedFull, oldExpiredFull, recentRevokedFull, activeFull]) {
      await sessions.create(s);
    }

    // Rate limit hits: one 2 days ago, one now
    clock.advance(-2 * DAY);
    await rateLimiter.hit("ip:old", { limit: 10, windowSeconds: 60 });
    clock.advance(2 * DAY);
    await rateLimiter.hit("ip:now", { limit: 10, windowSeconds: 60 });

    const useCase = new CleanExpiredSessions(sessions, rateLimiter, clock);
    const result = await useCase.execute();

    expect(result).toEqual({ deletedSessions: 3, deletedRateLimits: 1 });
    expect(await sessions.findById("p-old")).toBeNull();
    expect(await sessions.findById("f-rev-old")).toBeNull();
    expect(await sessions.findById("f-exp-old")).toBeNull();

    expect(await sessions.findById("p-new")).not.toBeNull();
    expect(await sessions.findById("f-rev-new")).not.toBeNull();
    expect(await sessions.findById("f-active")).not.toBeNull();
  });
});
