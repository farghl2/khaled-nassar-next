import "dotenv/config";
import { afterAll, describe, expect, it } from "vitest";
import { AddSlugRedirect, FindRedirect, IsSlugReserved } from "@/server/modules/redirects";
import { PrismaRedirectRepository } from "@/server/modules/redirects/infrastructure/prisma-redirect-repository";
import { createPrismaClient } from "@/server/platform/database/prisma-client";
import { PrismaTransactionRunner } from "@/server/platform/database/prisma-transaction-runner";
import { UuidV7Generator } from "@/server/platform/ids/uuid-v7-generator";
import { SystemClock } from "@/server/platform/clock/system-clock";
import { RecordingAuditLog, RecordingPageRevalidator } from "@/server/platform/testing/fakes";
import { MergeTags } from "@/server/modules/taxonomy/application/merge-tags.use-case";
import type { SlugRedirects } from "@/server/modules/taxonomy";
import { InMemoryArticleTaxonomyUsage } from "@/server/modules/taxonomy/application/__tests__/fakes/in-memory-taxonomy";
import { owner } from "@/server/modules/taxonomy/application/__tests__/taxonomy-test-kit";
import { CreateTag } from "@/server/modules/taxonomy/application/create-tag.use-case";
import { PrismaTagRepository } from "@/server/modules/taxonomy/infrastructure/prisma-tag-repository";

/** Wiring check: a merge touches tags, redirects and (through the port) article links: all in one PostgreSQL transaction. */
describe("MergeTags (PostgreSQL)", () => {
  const prisma = createPrismaClient(process.env.DATABASE_URL ?? "");
  const ids = new UuidV7Generator();
  const tags = new PrismaTagRepository(prisma);
  const redirectRepo = new PrismaRedirectRepository(prisma);
  const redirects: SlugRedirects = {
    // The test actor isn't a stored user, so the redirect rows record no author.
    add: (kind, oldSlug, newSlug) => new AddSlugRedirect(redirectRepo, ids).execute({ kind, oldSlug, newSlug, actorId: null }),
    isReserved: (kind, slug, currentSlug) => new IsSlugReserved(redirectRepo).execute({ kind, slug, ...(currentSlug ? { currentSlug } : {}) }),
  };
  const usage = new InMemoryArticleTaxonomyUsage();
  const merge = new MergeTags(tags, redirects, usage, new RecordingAuditLog(), new PrismaTransactionRunner(prisma), new RecordingPageRevalidator(), new SystemClock());
  const run = ids.newId().slice(-8);
  const created: string[] = [];

  const createTag = new CreateTag(tags, redirects, new RecordingAuditLog(), new PrismaTransactionRunner(prisma), new SystemClock(), ids);
  const save = async (word: string, nameAr: string) => {
    const tag = await createTag.execute(owner, { slug: `${word}-${run}`, nameAr: `${nameAr} ${run}`, nameEn: `${word} ${run}` });
    created.push(tag.id);
    return tag;
  };

  afterAll(async () => {
    await prisma.redirect.deleteMany({ where: { fromPath: { contains: run } } });
    await prisma.tag.updateMany({ where: { id: { in: created } }, data: { mergedIntoId: null } });
    await prisma.tag.deleteMany({ where: { id: { in: created } } });
    await prisma.$disconnect();
  });

  it("rolls everything back when the articles module fails", async () => {
    const kept = await save("kept", "باقي");
    const gone = await save("gone", "رايح");
    usage.failNextWrite = true;

    await expect(merge.execute(owner, { mergeTagId: gone.id, keepTagId: kept.id })).rejects.toThrow("articles module failed");

    expect((await tags.findById(gone.id))?.isLive).toBe(true);
    expect(await new FindRedirect(redirectRepo).execute({ path: `/ar/tags/gone-${run}` })).toBeNull();
  });

  it("merges, re-points earlier merges and redirects both languages", async () => {
    const kept = await save("final", "نهائي");
    const middle = await save("middle", "وسط");
    const older = await save("older", "قديم");
    await merge.execute(owner, { mergeTagId: older.id, keepTagId: middle.id });

    await merge.execute(owner, { mergeTagId: middle.id, keepTagId: kept.id });

    expect((await tags.findById(older.id))?.props.mergedIntoId).toBe(kept.id);
    const find = new FindRedirect(redirectRepo);
    expect(await find.execute({ path: `/en/tags/older-${run}` })).toEqual({ toPath: `/en/tags/final-${run}` });
    expect(await find.execute({ path: `/ar/tags/middle-${run}` })).toEqual({ toPath: `/ar/tags/final-${run}` });
  });
});
