import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createPrismaClient } from "@/server/platform/database/prisma-client";
import { PrismaTransactionRunner } from "@/server/platform/database/prisma-transaction-runner";
import { UuidV7Generator } from "@/server/platform/ids/uuid-v7-generator";
import { BriefDate } from "../../domain/brief-date";
import { DailyBrief, type Language } from "../../domain/daily-brief";
import { PrismaBriefRepository } from "../prisma-brief-repository";

/**
 * Briefs here are far in the future (from 2300, a different day each run), so the public queries
 * — newest brief, next scheduled time — only see this run's rows. Every row is removed afterwards.
 */
describe("brief repository (PostgreSQL)", () => {
  const prisma = createPrismaClient(process.env.DATABASE_URL ?? "");
  const ids = new UuidV7Generator();
  const briefs = new PrismaBriefRepository(prisma);
  const tx = new PrismaTransactionRunner(prisma);
  const firstDay = BriefDate.of("2300-01-01").addDays(Math.floor(Math.random() * 20000) * 10);
  const dayAt = (offset: number) => firstDay.addDays(offset);
  /** 06:00 UTC (09:00 Kuwait) on the run's day + offset. */
  const timeOn = (offset: number, hour = 6) => new Date(`${dayAt(offset).value}T${String(hour).padStart(2, "0")}:00:00Z`);
  const created = timeOn(-1);
  let userId = "";
  let audioId = "";
  let articleId = "";
  const briefIds: string[] = [];

  const item = (n: number, article: string | null = null) => ({ whatHappened: `What happened ${n}`, whyItMatters: `Why it matters ${n}`, articleId: article, myTake: n === 1 ? "My take" : null });

  function newBrief(offset: number, language: Language = "ar", itemCount = 3): DailyBrief {
    const brief = DailyBrief.create({ id: ids.newId(), language, briefDate: dayAt(offset), createdBy: userId, now: created });
    brief.replaceItems(Array.from({ length: itemCount }, (_, index) => item(index + 1)), created);
    briefIds.push(brief.id);
    return brief;
  }

  beforeAll(async () => {
    const role = await prisma.role.findFirstOrThrow();
    userId = ids.newId();
    await prisma.appUser.create({ data: { id: userId, name: "Brief tester", email: `brief-${userId}@example.com`, passwordHash: "x", roleId: role.id } });
    audioId = ids.newId();
    await prisma.media.create({
      data: { id: audioId, kind: "audio", bucket: "public", status: "ready", originalKey: `test/${audioId}`, originalFileName: "brief.mp3", mimeType: "audio/mpeg", bytes: BigInt(1000), uploadedBy: userId },
    });
    articleId = ids.newId();
    await prisma.article.create({ data: { id: articleId, originalLanguage: "ar", createdById: userId } });
  });

  afterAll(async () => {
    await prisma.dailyBrief.deleteMany({ where: { id: { in: briefIds } } });
    await prisma.article.deleteMany({ where: { createdById: userId } });
    await prisma.media.deleteMany({ where: { id: audioId } });
    await prisma.appUser.deleteMany({ where: { id: userId } });
    await prisma.$disconnect();
  });

  it("saves and loads a brief with its items in order, by id and by language and day", async () => {
    const brief = newBrief(0);
    brief.replaceItems([item(1, articleId), item(2), item(3), item(4)], created);
    brief.setAudio(audioId, created);
    await briefs.save(brief);

    const loaded = await briefs.findById(brief.id);
    expect(loaded?.props).toEqual(brief.props);
    expect(loaded?.props.items.map((i) => i.props.position)).toEqual([1, 2, 3, 4]);
    expect((await briefs.findByLanguageAndDate("ar", dayAt(0)))?.id).toBe(brief.id);
    expect(await briefs.findByLanguageAndDate("en", dayAt(0))).toBeNull();

    // Saving a shorter list replaces the items.
    brief.replaceItems([item(9)], created);
    await briefs.save(brief);
    expect((await briefs.findById(brief.id))?.props.items.map((i) => i.props.whatHappened)).toEqual(["What happened 9"]);
  });

  it("refuses a save from a stale version, and a second brief for the same language and day", async () => {
    const brief = newBrief(1);
    await briefs.save(brief);
    const loadedVersion = brief.props.updatedAt;
    brief.setAudio(null, timeOn(1, 1));
    await briefs.save(brief, { expectedVersion: loadedVersion });
    await expect(briefs.save(brief, { expectedVersion: loadedVersion })).rejects.toMatchObject({ code: "BRIEF_CHANGED" });

    const twin = DailyBrief.create({ id: ids.newId(), language: "ar", briefDate: dayAt(1), createdBy: userId, now: created });
    await expect(briefs.save(twin)).rejects.toThrow();
  });

  it("lists newest day first, filtered, with paging", async () => {
    const older = newBrief(2, "en");
    const newer = newBrief(3, "en");
    await briefs.save(older);
    await briefs.save(newer);
    const page = await briefs.list({ language: "en", page: 1, pageSize: 50 });
    const mine = page.items.map((b) => b.id).filter((id) => [older.id, newer.id].includes(id));
    expect(mine).toEqual([newer.id, older.id]);
    expect((await briefs.list({ date: dayAt(2), page: 1, pageSize: 5 })).items.map((b) => b.id)).toEqual([older.id]);
    expect((await briefs.list({ date: dayAt(2), status: "published", page: 1, pageSize: 5 })).items).toEqual([]);
  });

  it("finds public briefs at read time, the newest without a day, and the next scheduled time", async () => {
    const published = newBrief(10);
    published.publish(timeOn(10));
    const scheduled = newBrief(11);
    scheduled.schedule(timeOn(11), created);
    const draft = newBrief(12);
    for (const brief of [published, scheduled, draft]) await briefs.save(brief);

    const beforeTime = new Date(timeOn(11).getTime() - 1000);
    expect((await briefs.findPublic("ar", null, beforeTime))?.id).toBe(published.id);
    expect(await briefs.findPublic("ar", dayAt(11), beforeTime)).toBeNull();
    expect((await briefs.findPublic("ar", dayAt(11), timeOn(11)))?.id).toBe(scheduled.id);
    expect((await briefs.findPublic("ar", null, timeOn(11)))?.id).toBe(scheduled.id);
    expect(await briefs.findPublic("ar", dayAt(12), timeOn(12))).toBeNull();

    const archive = await briefs.listPublic("ar", timeOn(11), { page: 1, pageSize: 2 });
    expect(archive.items.map((b) => b.id)).toEqual([scheduled.id, published.id]);

    expect(await briefs.nextScheduledAt("ar", beforeTime)).toEqual(timeOn(11));
    expect(await briefs.nextScheduledAt("ar", timeOn(11))).toBeNull();
    expect(await briefs.nextScheduledAt("en", beforeTime)).toBeNull();
  });

  it("findDue locks due rows: a second connection skips them until the first commits", async () => {
    const due = newBrief(20, "en");
    due.schedule(timeOn(20), created);
    await briefs.save(due);
    const now = timeOn(21);

    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    let seenByFirst: string[] = [];
    const first = tx.run(async () => {
      seenByFirst = (await briefs.findDue(now, { ids: [due.id], limit: 5 })).map((b) => b.id);
      await held;
    });
    // Let the first transaction take its lock.
    while (seenByFirst.length === 0) await new Promise((resolve) => setTimeout(resolve, 20));
    const seenBySecond = await tx.run(async () => (await briefs.findDue(now, { ids: [due.id], limit: 5 })).map((b) => b.id));
    release();
    await first;

    expect(seenByFirst).toEqual([due.id]);
    expect(seenBySecond).toEqual([]);
    expect(await briefs.findDue(timeOn(19), { ids: [due.id], limit: 5 })).toEqual([]);
    expect(await briefs.findDue(now, { ids: [], limit: 5 })).toEqual([]);
  });

  it("enforces the state and item rules in the database", async () => {
    const brief = newBrief(30);
    await briefs.save(brief);
    await expect(prisma.dailyBrief.update({ where: { id: brief.id }, data: { status: "scheduled" } })).rejects.toThrow();
    await expect(prisma.dailyBrief.update({ where: { id: brief.id }, data: { status: "published" } })).rejects.toThrow();
    await expect(prisma.briefItem.create({ data: { id: ids.newId(), briefId: brief.id, position: 6, whatHappened: "x", whyItMatters: "y" } })).rejects.toThrow();
    await expect(prisma.briefItem.create({ data: { id: ids.newId(), briefId: brief.id, position: 1, whatHappened: "x", whyItMatters: "y" } })).rejects.toThrow();
    await expect(prisma.briefItem.create({ data: { id: ids.newId(), briefId: brief.id, position: 5, whatHappened: "x".repeat(201), whyItMatters: "y" } })).rejects.toThrow();
  });

  it("clears an item's article link when the article row is removed, refuses deleting used audio, and deletes items with the brief", async () => {
    const otherArticle = ids.newId();
    await prisma.article.create({ data: { id: otherArticle, originalLanguage: "ar", createdById: userId } });
    const brief = newBrief(40);
    brief.replaceItems([item(1, otherArticle), item(2), item(3)], created);
    brief.setAudio(audioId, created);
    await briefs.save(brief);

    await prisma.article.delete({ where: { id: otherArticle } });
    expect((await briefs.findById(brief.id))?.props.items[0]?.props.articleId).toBeNull();
    await expect(prisma.media.delete({ where: { id: audioId } })).rejects.toThrow();

    await briefs.delete(brief.id);
    expect(await prisma.briefItem.count({ where: { briefId: brief.id } })).toBe(0);
  });
});
