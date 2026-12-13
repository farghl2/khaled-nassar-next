import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createPrismaClient } from "@/server/platform/database/prisma-client";
import { PrismaTransactionRunner } from "@/server/platform/database/prisma-transaction-runner";
import { UuidV7Generator } from "@/server/platform/ids/uuid-v7-generator";
import { HomePin } from "../../domain/home-pin";
import { PrismaHomePinRepository } from "../prisma-home-pin-repository";

/**
 * `home_pin` has one row per language, shared with anything else using this database, so the rows found
 * before the test are put back afterwards.
 */
describe("home pin repository (PostgreSQL)", () => {
  const prisma = createPrismaClient(process.env.DATABASE_URL ?? "");
  const ids = new UuidV7Generator();
  const pins = new PrismaHomePinRepository(prisma);
  const tx = new PrismaTransactionRunner(prisma);
  const now = new Date("2026-12-13T09:00:00.000Z");
  let userId = "";
  let firstArticle = "";
  let secondArticle = "";
  let before: Awaited<ReturnType<typeof prisma.homePin.findMany>> = [];

  const pin = (language: "ar" | "en", articleId: string, pinnedUntil: Date | null) => HomePin.create({ language, articleId, pinnedUntil, pinnedBy: userId, now });

  beforeAll(async () => {
    before = await prisma.homePin.findMany();
    await prisma.homePin.deleteMany();
    const role = await prisma.role.findFirstOrThrow();
    userId = ids.newId();
    await prisma.appUser.create({ data: { id: userId, name: "Pin tester", email: `pin-${userId}@example.com`, passwordHash: "x", roleId: role.id } });
    firstArticle = ids.newId();
    secondArticle = ids.newId();
    await prisma.article.createMany({
      data: [
        { id: firstArticle, originalLanguage: "ar", createdById: userId },
        { id: secondArticle, originalLanguage: "ar", createdById: userId },
      ],
    });
  });

  afterAll(async () => {
    await prisma.homePin.deleteMany();
    if (before.length > 0) await prisma.homePin.createMany({ data: before });
    await prisma.article.deleteMany({ where: { createdById: userId } });
    await prisma.appUser.deleteMany({ where: { id: userId } });
    await prisma.$disconnect();
  });

  it("sets, reads, replaces and removes one pin per language", async () => {
    expect(await pins.current("ar")).toBeNull();

    await pins.set(pin("ar", firstArticle, new Date("2026-12-13T15:00:00.000Z")));
    await pins.set(pin("en", firstArticle, null));
    expect((await pins.current("ar"))?.props).toEqual({ language: "ar", articleId: firstArticle, pinnedUntil: new Date("2026-12-13T15:00:00.000Z"), pinnedBy: userId, createdAt: now });
    expect((await pins.current("en"))?.props.pinnedUntil).toBeNull();

    await pins.set(pin("ar", secondArticle, null));
    expect((await pins.current("ar"))?.props).toMatchObject({ articleId: secondArticle, pinnedUntil: null });
    expect(await prisma.homePin.count()).toBe(2);

    expect((await pins.remove("ar"))?.props.articleId).toBe(secondArticle);
    expect(await pins.remove("ar")).toBeNull();
    expect(await pins.current("ar")).toBeNull();
    expect((await pins.current("en"))?.props.articleId).toBe(firstArticle);
  });

  it("writes inside the caller's transaction: a failed transaction leaves the pin as it was", async () => {
    await pins.set(pin("ar", firstArticle, null));

    await expect(
      tx.run(async () => {
        await pins.set(pin("ar", secondArticle, null));
        throw new Error("audit failed");
      }),
    ).rejects.toThrow("audit failed");

    expect((await pins.current("ar"))?.props.articleId).toBe(firstArticle);
  });

  it("keeps a pin that has ended: reads decide whether it is in effect (ADR 016)", async () => {
    await pins.set(new HomePin({ language: "en", articleId: secondArticle, pinnedUntil: new Date("2026-01-01T00:00:00.000Z"), pinnedBy: userId, createdAt: now }));

    const found = await pins.current("en");
    expect(found?.props.articleId).toBe(secondArticle);
    expect(found?.isInEffectAt(now)).toBe(false);
  });
});
