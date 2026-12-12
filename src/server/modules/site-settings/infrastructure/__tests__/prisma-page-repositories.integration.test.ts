import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createPrismaClient } from "@/server/platform/database/prisma-client";
import { UuidV7Generator } from "@/server/platform/ids/uuid-v7-generator";
import { Page } from "../../domain/page";
import { PrismaPageRepository, PrismaPageRevisionRepository } from "../prisma-page-repositories";

describe("page repositories (PostgreSQL)", () => {
  const prisma = createPrismaClient(process.env.DATABASE_URL ?? "");
  const ids = new UuidV7Generator();
  const pages = new PrismaPageRepository(prisma);
  const revisions = new PrismaPageRevisionRepository(prisma);
  const run = ids.newId().slice(-8);
  const now = new Date("2026-12-12T10:00:00Z");
  const later = new Date("2026-12-13T10:00:00Z");
  const pageIds: string[] = [];
  let userId = "";
  const text = (value: string) => [{ type: "paragraph" as const, content: [{ text: value }] }];

  function newPage(slug: string) {
    const page = Page.createCustom({ id: ids.newId(), titleAr: "صفحة", titleEn: "Page", slug, createdBy: userId, now });
    pageIds.push(page.props.id);
    return page;
  }

  beforeAll(async () => {
    const role = await prisma.role.findFirstOrThrow();
    userId = ids.newId();
    await prisma.appUser.create({ data: { id: userId, name: "Page tester", email: `pages-${userId}@example.com`, passwordHash: "x", roleId: role.id } });
  });

  afterAll(async () => {
    await prisma.page.deleteMany({ where: { id: { in: pageIds } } });
    await prisma.appUser.deleteMany({ where: { id: userId } });
    await prisma.$disconnect();
  });

  it("saves the working copy and finds the page by the slug readers use", async () => {
    const page = newPage(`old-${run}`);
    page.updateDraft({ titleEn: "Policy", bodyAr: text("نص"), bodyEn: text("Text") }, userId, now);
    await pages.save(page);
    expect(await pages.findPublicBySlug(`old-${run}`)).toBeNull();

    page.publish(userId, now);
    await pages.save(page);
    page.updateDraft({ slug: `new-${run}` }, userId, later);
    await pages.save(page);

    const found = await pages.findPublicBySlug(`old-${run}`);
    expect(found?.props).toMatchObject({ slug: `new-${run}`, status: "published", published: { slug: `old-${run}`, titleEn: "Policy" } });
    expect(await pages.findPublicBySlug(`new-${run}`)).toBeNull();
    expect(await pages.isSlugUsed(`old-${run}`)).toBe(true);
    expect(await pages.isSlugUsed(`old-${run}`, page.props.id)).toBe(false);
  });

  it("keeps a deleted page's slug used and out of the live list", async () => {
    const page = newPage(`gone-${run}`);
    page.delete(userId, now);
    await pages.save(page);
    expect(await pages.isSlugUsed(`gone-${run}`)).toBe(true);
    expect((await pages.listLive()).map((live) => live.props.id)).not.toContain(page.props.id);
    expect(await pages.findById(page.props.id)).not.toBeNull();
  });

  it("refuses two rows with one slug", async () => {
    await pages.save(newPage(`twin-${run}`));
    await expect(pages.save(newPage(`twin-${run}`))).rejects.toThrow();
  });

  it("lists revisions newest first", async () => {
    const page = newPage(`revised-${run}`);
    await pages.save(page);
    await revisions.append({ id: ids.newId(), pageId: page.props.id, action: "published", snapshot: page.snapshot(), createdBy: userId, createdAt: now });
    await revisions.append({ id: ids.newId(), pageId: page.props.id, action: "unpublished", snapshot: page.snapshot(), createdBy: userId, createdAt: later });
    const { items, total } = await revisions.listForPage(page.props.id, { page: 1, pageSize: 10 });
    expect(total).toBe(2);
    expect(items.map((item) => item.action)).toEqual(["unpublished", "published"]);
    expect((await revisions.latest(1))[0]?.createdAt.getTime()).toBeGreaterThanOrEqual(later.getTime());
  });
});
