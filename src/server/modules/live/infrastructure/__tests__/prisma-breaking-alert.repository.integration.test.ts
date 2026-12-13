import "dotenv/config";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createPrismaClient } from "@/server/platform/database/prisma-client";
import { PrismaTransactionRunner } from "@/server/platform/database/prisma-transaction-runner";
import { UuidV7Generator } from "@/server/platform/ids/uuid-v7-generator";
import { BreakingAlert, type BreakingAlertProps } from "../../domain/breaking-alert";
import { PrismaBreakingAlertRepository } from "../prisma-breaking-alert-repository";
import { PrismaLiveCoverageLookup } from "../prisma-live-coverage-lookup";

/**
 * `breaking_alert` (spec 06 §6). The EXCLUDE constraint is checked across the whole table, so the test uses
 * times far in the future (year 2090) that no other suite touches, and removes its rows afterwards.
 */
describe("breaking alert repository (PostgreSQL)", () => {
  const prisma = createPrismaClient(process.env.DATABASE_URL ?? "");
  const ids = new UuidV7Generator();
  const alerts = new PrismaBreakingAlertRepository(prisma);
  const coverages = new PrismaLiveCoverageLookup(prisma);
  const tx = new PrismaTransactionRunner(prisma);
  const T0 = new Date("2090-01-01T09:00:00.000Z");
  const HOUR = 60 * 60 * 1000;
  const at = (hours: number) => new Date(T0.getTime() + hours * HOUR);
  let userId = "";
  let firstArticle = "";
  let secondArticle = "";
  let coverageId = "";

  const alert = (props: Partial<BreakingAlertProps> & { startsAt: Date; endsAt: Date }) =>
    new BreakingAlert({ id: ids.newId(), language: "ar", articleId: firstArticle, liveCoverageId: null, createdBy: userId, ...props });
  const insertRaw = (props: { language: "ar" | "en"; startsAt: Date; endsAt: Date }) =>
    prisma.breakingAlert.create({ data: { id: ids.newId(), language: props.language, articleId: firstArticle, startsAt: props.startsAt, endsAt: props.endsAt } });

  beforeAll(async () => {
    const role = await prisma.role.findFirstOrThrow();
    userId = ids.newId();
    await prisma.appUser.create({ data: { id: userId, name: "Breaking tester", email: `breaking-${userId}@example.com`, passwordHash: "x", roleId: role.id } });
    firstArticle = ids.newId();
    secondArticle = ids.newId();
    await prisma.article.createMany({
      data: [
        { id: firstArticle, originalLanguage: "ar", createdById: userId },
        { id: secondArticle, originalLanguage: "ar", createdById: userId },
      ],
    });
    coverageId = ids.newId();
    await prisma.liveCoverage.create({
      data: {
        id: coverageId,
        slug: `breaking-test-${coverageId.slice(-8)}`,
        language: "ar",
        title: "تغطية للتجربة",
        pinnedSummary: "ملخص التغطية للتجربة",
        summaryUpdatedAt: T0,
        startedAt: T0,
        createdById: userId,
      },
    });
  });

  beforeEach(async () => {
    await prisma.breakingAlert.deleteMany({ where: { OR: [{ createdById: userId }, { articleId: { in: [firstArticle, secondArticle] } }] } });
  });

  afterAll(async () => {
    await prisma.breakingAlert.deleteMany({ where: { OR: [{ createdById: userId }, { articleId: { in: [firstArticle, secondArticle] } }, { liveCoverageId: coverageId }] } });
    await prisma.liveCoverage.deleteMany({ where: { id: coverageId } });
    await prisma.article.deleteMany({ where: { createdById: userId } });
    await prisma.appUser.deleteMany({ where: { id: userId } });
    await prisma.$disconnect();
  });

  it("saves, reads and finds the active banner by language and by article, deciding by time", async () => {
    const saved = alert({ startsAt: at(0), endsAt: at(6) });
    await alerts.save(saved);

    expect((await alerts.findById(saved.id))?.props).toEqual(saved.props);
    expect((await alerts.findActive("ar", at(1)))?.id).toBe(saved.id);
    expect(await alerts.findActive("ar", at(-1))).toBeNull();
    expect(await alerts.findActive("ar", at(6))).toBeNull();
    expect(await alerts.findActive("en", at(1))).toBeNull();
    expect((await alerts.findActiveByArticle(firstArticle, "ar", at(1)))?.id).toBe(saved.id);
    expect(await alerts.findActiveByArticle(secondArticle, "ar", at(1))).toBeNull();
    expect(await alerts.findActiveByArticle(firstArticle, "en", at(1))).toBeNull();
  });

  it("updates the end and the live coverage of a saved banner", async () => {
    const saved = alert({ startsAt: at(0), endsAt: at(6) });
    await alerts.save(saved);
    saved.pointTo(coverageId, at(1));
    saved.hide(at(2));
    await alerts.save(saved);

    expect((await alerts.findById(saved.id))?.props).toMatchObject({ endsAt: at(2), liveCoverageId: coverageId });
  });

  it("the EXCLUDE constraint refuses two overlapping banners in one language", async () => {
    await insertRaw({ language: "ar", startsAt: at(0), endsAt: at(6) });
    await expect(insertRaw({ language: "ar", startsAt: at(5), endsAt: at(8) })).rejects.toThrow();
    await expect(insertRaw({ language: "ar", startsAt: at(-1), endsAt: at(1) })).rejects.toThrow();
  });

  it("the EXCLUDE constraint allows back-to-back banners and banners in different languages", async () => {
    await insertRaw({ language: "ar", startsAt: at(0), endsAt: at(6) });
    await expect(insertRaw({ language: "ar", startsAt: at(6), endsAt: at(12) })).resolves.toBeTruthy();
    await expect(insertRaw({ language: "en", startsAt: at(1), endsAt: at(5) })).resolves.toBeTruthy();
  });

  it("refuses a banner with no target or one that ends before it starts", async () => {
    await expect(prisma.breakingAlert.create({ data: { id: ids.newId(), language: "en", startsAt: at(20), endsAt: at(21) } })).rejects.toThrow();
    await expect(prisma.breakingAlert.create({ data: { id: ids.newId(), language: "en", articleId: firstArticle, startsAt: at(21), endsAt: at(20) } })).rejects.toThrow();
  });

  it("replaces inside one transaction with the language locked: the old banner ends where the new one starts", async () => {
    const old = alert({ startsAt: at(0), endsAt: at(6) });
    await alerts.save(old);

    await tx.run(async () => {
      const current = await alerts.findActive("ar", at(2), { lock: true });
      current!.endForReplacement(at(2));
      await alerts.save(current!);
      await alerts.save(alert({ articleId: secondArticle, startsAt: at(2), endsAt: at(8) }));
    });

    expect((await alerts.findActive("ar", at(2)))?.props.articleId).toBe(secondArticle);
    expect((await alerts.findById(old.id))?.props.endsAt).toEqual(at(2));
  });

  it("a failed replace leaves the old banner on", async () => {
    const old = alert({ startsAt: at(0), endsAt: at(6) });
    await alerts.save(old);

    await expect(
      tx.run(async () => {
        const current = await alerts.findActive("ar", at(2), { lock: true });
        current!.endForReplacement(at(2));
        await alerts.save(current!);
        throw new Error("audit failed");
      }),
    ).rejects.toThrow("audit failed");

    expect((await alerts.findActive("ar", at(3)))?.id).toBe(old.id);
  });

  it("lists newest first, by language, with the total", async () => {
    const first = alert({ startsAt: at(0), endsAt: at(1) });
    const second = alert({ startsAt: at(2), endsAt: at(3) });
    const english = alert({ language: "en", startsAt: at(0), endsAt: at(4) });
    for (const item of [first, second, english]) await alerts.save(item);

    const arabic = await alerts.list({ language: "ar", page: 1, pageSize: 10 });
    expect(arabic.items.map((item) => item.id).slice(0, 2)).toEqual([second.id, first.id]);
    expect(arabic.total).toBeGreaterThanOrEqual(2);
    expect((await alerts.list({ language: "ar", page: 1, pageSize: 1 })).items).toHaveLength(1);
  });

  it("looks up live coverages by id for the banner's link", async () => {
    expect(await coverages.byIds([coverageId, ids.newId()])).toEqual([
      { id: coverageId, slug: `breaking-test-${coverageId.slice(-8)}`, title: "تغطية للتجربة", language: "ar", status: "live" },
    ]);
    expect(await coverages.byIds([])).toEqual([]);
  });
});
