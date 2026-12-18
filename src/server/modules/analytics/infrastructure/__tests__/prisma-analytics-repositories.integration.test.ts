import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createPrismaClient } from "@/server/platform/database/prisma-client";
import { UuidV7Generator } from "@/server/platform/ids/uuid-v7-generator";
import { PrismaArticleViewCounter, PrismaCrawlerVisits, PrismaReportCache } from "../prisma-analytics-repositories";

describe("analytics repositories (PostgreSQL, spec 11 §6)", () => {
  const prisma = createPrismaClient(process.env.DATABASE_URL ?? "");
  const ids = new UuidV7Generator();
  const counter = new PrismaArticleViewCounter(prisma);
  const visits = new PrismaCrawlerVisits(prisma);
  const cache = new PrismaReportCache(prisma);
  let userId = "";
  const articles: string[] = [];
  /** A path no other run uses, so counts from other tests never mix in. */
  const path = `/ar/articles/analytics-${ids.newId()}`;

  beforeAll(async () => {
    const role = await prisma.role.findFirstOrThrow();
    userId = ids.newId();
    await prisma.appUser.create({ data: { id: userId, name: "Analytics tester", email: `analytics-${userId}@example.com`, passwordHash: "x", roleId: role.id } });
    articles.push(ids.newId(), ids.newId());
    await prisma.article.createMany({ data: articles.map((id) => ({ id, originalLanguage: "ar" as const, createdById: userId })) });
  });

  afterAll(async () => {
    await prisma.crawlerVisitDaily.deleteMany({ where: { path } });
    await prisma.reportCache.deleteMany({ where: { cacheKey: { startsWith: `test:${userId}` } } });
    await prisma.article.deleteMany({ where: { id: { in: articles } } });
    await prisma.appUser.delete({ where: { id: userId } });
    await prisma.$disconnect();
  });

  it("counts 20 parallel views as exactly 20", async () => {
    const [first] = articles as [string, string];
    await Promise.all(Array.from({ length: 20 }, () => counter.add(first, "ar", "2026-12-18")));
    expect(await counter.totals([first], "2026-12-12", "2026-12-18")).toEqual(new Map([[first, 20]]));
  });

  it("sums a range across languages and ranks the most read per language", async () => {
    const [first, second] = articles as [string, string];
    await counter.add(second, "ar", "2026-12-17");
    await counter.add(second, "en", "2026-12-17");
    await counter.add(second, "ar", "2026-12-01");
    expect((await counter.totals([second], "2026-12-12", "2026-12-18")).get(second)).toBe(2);
    const top = await counter.top("ar", "2026-12-12", "2026-12-18", 100);
    expect(top.findIndex((row) => row.articleId === first)).toBeLessThan(top.findIndex((row) => row.articleId === second));
    expect(top.find((row) => row.articleId === second)?.views).toBe(1);
  });

  it("counts crawler visits atomically and deletes old days", async () => {
    const visit = { bot: "GPTBot", botGroup: "training" as const, day: "2026-12-18", path, verified: false, refused: true };
    await Promise.all([visits.add(visit), visits.add(visit), visits.add({ ...visit, day: "2020-01-01" })]);
    const rows = await prisma.crawlerVisitDaily.findMany({ where: { path }, orderBy: { day: "asc" } });
    expect(rows.map((row) => row.visits)).toEqual([1, 2]);
    expect(await visits.deleteBefore("2020-01-02")).toBeGreaterThanOrEqual(1);
    expect(await prisma.crawlerVisitDaily.count({ where: { path } })).toBe(1);
  });

  it("stores, replaces and purges cached answers, keeping the listed reports", async () => {
    const key = `test:${userId}`;
    await cache.put(`${key}:a`, "overview", { users: 1 }, new Date("2020-01-01T00:00:00Z"));
    await cache.put(`${key}:a`, "overview", { users: 2 }, new Date("2020-01-02T00:00:00Z"));
    await cache.put(`${key}:b`, "crawler-ip-ranges", ["1.2.3.0/24"], new Date("2020-01-01T00:00:00Z"));
    expect(await cache.get(`${key}:a`)).toEqual({ payload: { users: 2 }, fetchedAt: new Date("2020-01-02T00:00:00Z") });
    await cache.deleteOlderThan(new Date("2020-02-01T00:00:00Z"), ["crawler-ip-ranges"]);
    expect(await cache.get(`${key}:a`)).toBeNull();
    expect(await cache.get(`${key}:b`)).not.toBeNull();
    expect(await cache.get("missing")).toBeNull();
  });
});
