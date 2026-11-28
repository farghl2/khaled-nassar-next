import "dotenv/config";
import { afterAll, describe, expect, it } from "vitest";
import { createPrismaClient } from "@/server/platform/database/prisma-client";
import { FixedClock } from "@/server/platform/clock/fixed-clock";
import { UuidV7Generator } from "@/server/platform/ids/uuid-v7-generator";
import { PostgresRateLimiter } from "../postgres-rate-limiter";

/** Needs PostgreSQL with migrations applied. */
describe("PostgresRateLimiter (PostgreSQL)", () => {
  const prisma = createPrismaClient(process.env.DATABASE_URL ?? "");
  const ids = new UuidV7Generator();
  const at = (iso: string) => new PostgresRateLimiter(prisma, new FixedClock(new Date(iso)));

  afterAll(() => prisma.$disconnect());

  it("allows hits up to the limit, then refuses with the time left", async () => {
    const key = `test:${ids.newId()}`;
    const limiter = at("2026-11-28T10:00:15Z");
    const results = [];
    for (let i = 0; i < 4; i++) results.push(await limiter.hit(key, { limit: 3, windowSeconds: 60 }));

    expect(results.map((r) => r.allowed)).toEqual([true, true, true, false]);
    expect(results[3]?.retryAfterSeconds).toBe(45);
  });

  it("counts correctly when many requests arrive at once", async () => {
    const key = `test:${ids.newId()}`;
    const limiter = at("2026-11-28T10:00:15Z");
    const results = await Promise.all(Array.from({ length: 12 }, () => limiter.hit(key, { limit: 5, windowSeconds: 60 })));

    expect(results.filter((r) => r.allowed)).toHaveLength(5);
  });

  it("starts counting again in the next window", async () => {
    const key = `test:${ids.newId()}`;
    await at("2026-11-28T10:00:15Z").hit(key, { limit: 1, windowSeconds: 60 });

    expect((await at("2026-11-28T10:00:59Z").hit(key, { limit: 1, windowSeconds: 60 })).allowed).toBe(false);
    expect((await at("2026-11-28T10:01:00Z").hit(key, { limit: 1, windowSeconds: 60 })).allowed).toBe(true);
  });

  it("removes old windows", async () => {
    const key = `test:${ids.newId()}`;
    await at("2020-01-01T00:00:00Z").hit(key, { limit: 1, windowSeconds: 60 });

    await at("2026-11-28T10:00:00Z").removeWindowsBefore(new Date("2021-01-01T00:00:00Z"));

    expect(await prisma.rateLimitHit.count({ where: { key } })).toBe(0);
  });
});
