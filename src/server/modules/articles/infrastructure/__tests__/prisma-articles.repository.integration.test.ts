import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createPrismaClient } from "@/server/platform/database/prisma-client";
import { outsideTransaction, PrismaTransactionRunner } from "@/server/platform/database/prisma-transaction-runner";
import { UuidV7Generator } from "@/server/platform/ids/uuid-v7-generator";
import { Article } from "../../domain/article";
import { applyPatch, EMPTY_COPY } from "../../domain/working-copy";
import { PrismaArticleRepository } from "../prisma-article-repository";
import { PrismaPreviewLinkRepository } from "../prisma-preview-link-repository";
import { PrismaChecklistQuestionRepository, PrismaCorrectionRepository, PrismaRevisionRepository } from "../prisma-revision-repositories";

describe("articles repositories (PostgreSQL)", () => {
  const prisma = createPrismaClient(process.env.DATABASE_URL ?? "");
  const ids = new UuidV7Generator();
  const articles = new PrismaArticleRepository(prisma);
  const revisions = new PrismaRevisionRepository(prisma);
  const corrections = new PrismaCorrectionRepository(prisma);
  const questions = new PrismaChecklistQuestionRepository(prisma);
  const tx = new PrismaTransactionRunner(prisma);
  const run = ids.newId().slice(-8);
  const now = new Date();
  let userId = "";
  let sectionA = "";
  let sectionB = "";
  let tagA = "";
  let tagB = "";

  const section = async (word: string, position: number) => {
    const id = ids.newId();
    await prisma.section.create({
      data: { id, slug: `${word}-${run}`, nameAr: `قسم ${word} ${run}`, nameEn: `${word} ${run}`, nameArKey: `${word}${run}ar`, nameEnKey: `${word}${run}en`, menuPosition: 900 + position },
    });
    return id;
  };
  const tag = async (word: string) => {
    const id = ids.newId();
    await prisma.tag.create({
      data: { id, slug: `${word}-${run}`, nameAr: `وسم ${word} ${run}`, nameEn: `${word} ${run}`, nameArKey: `${word}${run}ar`, nameEnKey: `${word}${run}en`, searchText: word },
    });
    return id;
  };

  const newArticle = (title: string) => {
    const article = Article.create({
      id: ids.newId(),
      translationId: ids.newId(),
      language: "ar",
      createdBy: userId,
      sectionId: sectionA,
      type: "news",
      copy: applyPatch(EMPTY_COPY, {
        title,
        whatHappened: ["One", "Two"],
        body: [{ type: "paragraph", content: [{ text: "نص", marks: ["bold"] }] }],
        sources: [{ description: "Gazette", url: "https://example.com" }, { description: "Ministry", url: null }],
      }),
      now,
    });
    article.updateSettings({ tagIds: [tagA, tagB] }, now);
    return article;
  };

  beforeAll(async () => {
    const role = await prisma.role.findFirstOrThrow();
    userId = ids.newId();
    await prisma.appUser.create({ data: { id: userId, name: "Article tester", email: `articles-${userId}@example.com`, passwordHash: "x", roleId: role.id } });
    sectionA = await section("politics", 1);
    sectionB = await section("economy", 2);
    tagA = await tag("assembly");
    tagB = await tag("housing");
  });

  afterAll(async () => {
    await prisma.$executeRawUnsafe('ALTER TABLE "correction" DISABLE TRIGGER "correction_no_delete"');
    try {
      await prisma.correction.deleteMany({ where: { createdById: userId } });
    } finally {
      await prisma.$executeRawUnsafe('ALTER TABLE "correction" ENABLE TRIGGER "correction_no_delete"');
    }
    await prisma.articleTranslation.updateMany({ where: { article: { createdById: userId } }, data: { publishedRevisionId: null, scheduledRevisionId: null, status: "draft" } });
    await prisma.article.deleteMany({ where: { createdById: userId } });
    await prisma.tag.deleteMany({ where: { id: { in: [tagA, tagB] } } });
    await prisma.section.deleteMany({ where: { id: { in: [sectionA, sectionB] } } });
    await prisma.appUser.deleteMany({ where: { id: userId } });
    await prisma.$disconnect();
  });

  it("saves and loads the whole aggregate, including sources, tags and authors", async () => {
    const article = newArticle(`Round trip ${run}`);
    article.setSlug(`round-trip-${run}`, now);
    article.addTranslation({ id: ids.newId(), language: "en", createdBy: userId, now });
    await articles.save(article);

    const loaded = await articles.findById(article.id);
    expect(loaded?.props).toMatchObject({ slug: `round-trip-${run}`, tagIds: [tagA, tagB], authorIds: [userId], type: "news" });
    expect(loaded?.translation("ar").props.copy).toEqual(article.translation("ar").props.copy);
    expect(loaded?.translations.map((t) => t.props.language)).toEqual(["ar", "en"]);
    expect((await articles.findBySlug(`round-trip-${run}`))?.id).toBe(article.id);
    expect(await articles.slugExists(`round-trip-${run}`)).toBe(true);
    expect(await articles.slugExists(`round-trip-${run}`, article.id)).toBe(false);

    loaded!.updateSettings({ tagIds: [tagB] }, now);
    loaded!.translation("ar").saveCopy({ patch: { sources: [] }, baseVersion: 0, lockToken: "tab", user: { id: userId, name: "T" }, now });
    await articles.save(loaded!);
    const again = await articles.findById(article.id);
    expect(again?.props.tagIds).toEqual([tagB]);
    expect(again?.translation("ar").props).toMatchObject({ workingVersion: 1, lock: { token: "tab", userId } });
    expect(again?.translation("ar").props.copy.sources).toEqual([]);
  });

  it("keeps slugs unique and refuses a non-English slug", async () => {
    const first = newArticle(`Unique ${run}`);
    first.setSlug(`unique-${run}`, now);
    await articles.save(first);
    const second = newArticle(`Unique 2 ${run}`);
    second.setSlug(`unique-${run}`, now);
    await expect(articles.save(second)).rejects.toThrow();
    const arabic = newArticle(`Arabic ${run}`);
    arabic.props.slug = "قانون";
    await expect(articles.save(arabic)).rejects.toThrow();
  });

  it("numbers revisions per translation, stores checklist answers, and publishes with a revision", async () => {
    const article = newArticle(`Revisions ${run}`);
    await articles.save(article);
    const translation = article.translation("ar");
    const [question] = await questions.list();
    const snapshot = { ...translation.props.copy, ...article.sharedSnapshot(), cardLine: null };
    const base = { snapshot, note: null, restoredFromId: null, riskyConfirmed: false, createdBy: userId, createdAt: now, translationId: translation.props.id };
    const first = await tx.run(() => revisions.add({ ...base, id: ids.newId(), kind: "draft", checklist: [] }));
    const second = await tx.run(() =>
      revisions.add({
        ...base,
        id: ids.newId(),
        kind: "first_publish",
        checklist: [{ questionId: question!.id, answer: false, questionTextAr: question!.textAr, questionTextEn: question!.textEn }],
      }),
    );
    expect([first.version, second.version]).toEqual([1, 2]);
    expect((await revisions.findById(second.id))?.checklist).toHaveLength(1);
    expect((await revisions.listForTranslation(translation.props.id)).map((r) => r.version)).toEqual([2, 1]);
    expect((await revisions.findById(first.id))?.snapshot.body).toEqual(translation.props.copy.body);

    translation.publish({ revisionId: second.id, publisherId: userId, now });
    await articles.save(article);
    expect((await articles.findById(article.id))?.translation("ar").props.publishedRevisionId).toBe(second.id);

    const correctionId = ids.newId();
    await corrections.add({ id: correctionId, translationId: translation.props.id, revisionId: second.id, description: "The date was wrong", correctedAt: now, createdBy: userId });
    await corrections.updateDescription(correctionId, "The date was wrong, now fixed");
    expect((await corrections.listForTranslation(translation.props.id))[0]?.description).toBe("The date was wrong, now fixed");
    expect((await corrections.findById(correctionId))?.revisionId).toBe(second.id);
    await expect(prisma.correction.delete({ where: { id: correctionId } })).rejects.toThrow(/never deleted/);
  });

  it("refuses a published status without a revision", async () => {
    const article = newArticle(`Bad status ${run}`);
    article.translation("ar").props.status = "published";
    await expect(articles.save(article)).rejects.toThrow();
  });

  it("lists for the dashboard with filters, search and own-articles only", async () => {
    const own = newArticle(`Dashboard needle ${run}`);
    own.translation("ar").submit(userId, now);
    await articles.save(own);
    const result = await articles.listForDashboard({ q: `needle ${run}`, status: "ready_for_review", language: "ar", sectionId: sectionA, type: "news", missingTranslation: true, onlyAuthorId: userId, page: 1, pageSize: 10 });
    expect(result.items.map((a) => a.id)).toEqual([own.id]);
    expect(result.total).toBe(1);
    expect(result.waitingForReview).toBeGreaterThanOrEqual(1);
    const none = await articles.listForDashboard({ q: `needle ${run}`, onlyAuthorId: ids.newId(), page: 1, pageSize: 10 });
    expect(none.total).toBe(0);
    const archived = await articles.listForDashboard({ status: "archived", waitingForReview: true, from: new Date(0), to: new Date(Date.now() + 60_000), page: 1, pageSize: 10 });
    expect(archived.items.every((a) => a.isArchived)).toBe(true);
  });

  it("finds due scheduled translations, locked with SKIP LOCKED", async () => {
    const article = newArticle(`Scheduled ${run}`);
    await articles.save(article);
    const translation = article.translation("ar");
    const revision = await tx.run(() =>
      revisions.add({ id: ids.newId(), translationId: translation.props.id, kind: "draft", snapshot: { ...translation.props.copy, ...article.sharedSnapshot(), cardLine: null }, note: null, restoredFromId: null, riskyConfirmed: false, checklist: [], createdBy: userId, createdAt: now }),
    );
    translation.schedule({ revisionId: revision.id, publishAt: new Date(now.getTime() + 5 * 60_000), publisherId: userId, now });
    await articles.save(article);
    const later = new Date(now.getTime() + 10 * 60_000);
    const due = await tx.run(() => articles.findDueScheduled(later, 500));
    expect(due).toContainEqual({ articleId: article.id, language: "ar" });

    // A second connection skips the row the first transaction holds.
    const other = createPrismaClient(process.env.DATABASE_URL ?? "");
    const otherRepo = new PrismaArticleRepository(other);
    await tx.run(async () => {
      await articles.findDueScheduled(later, 500);
      const seen = await outsideTransaction(() => new PrismaTransactionRunner(other).run(() => otherRepo.findDueScheduled(later, 500)));
      expect(seen).not.toContainEqual({ articleId: article.id, language: "ar" });
    });
    await other.$disconnect();
  });

  it("answers taxonomy usage and moves links", async () => {
    const article = newArticle(`Usage ${run}`);
    await articles.save(article);
    const revision = await tx.run(() =>
      revisions.add({ id: ids.newId(), translationId: article.translation("ar").props.id, kind: "first_publish", snapshot: { ...article.translation("ar").props.copy, ...article.sharedSnapshot(), cardLine: null }, note: null, restoredFromId: null, riskyConfirmed: false, checklist: [], createdBy: userId, createdAt: now }),
    );
    article.translation("ar").publish({ revisionId: revision.id, publisherId: userId, now });
    await articles.save(article);

    const sections = await articles.sectionUsage([sectionA]);
    expect(sections.get(sectionA)?.published.ar).toBeGreaterThanOrEqual(1);
    expect((await articles.sectionUsage()).has(sectionA)).toBe(true);
    expect(await articles.sectionUsage([])).toEqual(new Map());
    expect((await articles.tagUsage([tagA])).get(tagA)?.total).toBeGreaterThanOrEqual(1);
    expect(await articles.tagUsage([])).toEqual(new Map());
    expect((await articles.lastPublishedAt("section", "ar")).get(sectionA)).toBeInstanceOf(Date);
    expect((await articles.lastPublishedAt("tag", "ar")).get(tagB)).toBeInstanceOf(Date);

    const moved = await tx.run(() => articles.moveTagLinks(tagA, tagB));
    expect(moved).toContain(article.id);
    expect((await articles.findById(article.id))?.props.tagIds).toEqual([tagB]);
    expect(await tx.run(() => articles.removeTagLinks(tagB))).toContain(article.id);
    expect(await tx.run(() => articles.moveSectionArticles(sectionA, sectionB))).toContain(article.id);
    expect((await articles.findById(article.id))?.props.sectionId).toBe(sectionB);
    await expect(prisma.section.delete({ where: { id: sectionB } })).rejects.toThrow();
  });

  it("finds an article by its quick-publish client id, and keeps the seeded checklist", async () => {
    const clientRequestId = ids.newId();
    const article = Article.create({ id: ids.newId(), translationId: ids.newId(), language: "ar", createdBy: userId, clientRequestId, now });
    await articles.save(article);
    expect((await articles.findByClientRequestId(clientRequestId))?.id).toBe(article.id);

    const list = await questions.list();
    expect(list.filter((q) => q.isActive).length).toBeGreaterThanOrEqual(6);
    expect(list.filter((q) => q.inBreakingChecklist && q.isActive).length).toBeGreaterThanOrEqual(3);
  });

  it("replaces checklist questions, deactivating the ones left out", async () => {
    const before = await questions.list();
    const extra = { id: ids.newId(), textAr: "سؤال تجربة", textEn: "Test question", riskyAnswer: "yes" as const, inBreakingChecklist: false, isActive: true, position: 99 };
    await questions.replace([...before, extra]);
    expect((await questions.list()).find((q) => q.id === extra.id)?.isActive).toBe(true);
    await questions.replace(before);
    expect((await questions.list()).find((q) => q.id === extra.id)?.isActive).toBe(false);
    await prisma.checklistQuestion.delete({ where: { id: extra.id } });
  });

  it("lists published translations with their published text, by section, tag and type, newest first", async () => {
    const make = async (title: string, at: Date) => {
      const article = newArticle(title);
      await articles.save(article);
      const translation = article.translation("ar");
      const revision = await tx.run(() =>
        revisions.add({ id: ids.newId(), translationId: translation.props.id, kind: "first_publish", snapshot: { ...translation.props.copy, ...article.sharedSnapshot(), cardLine: null }, note: null, restoredFromId: null, riskyConfirmed: false, checklist: [], createdBy: userId, createdAt: at }),
      );
      translation.publish({ revisionId: revision.id, publisherId: userId, now: at });
      await articles.save(article);
      return article;
    };
    const older = await make(`Listed older ${run}`, new Date(now.getTime() + 1_000));
    const newer = await make(`Listed newer ${run}`, new Date(now.getTime() + 2_000));
    newer.translation("ar").saveCopy({ patch: { title: "not published yet" }, baseVersion: 0, lockToken: "tab", user: { id: userId, name: "T" }, now });
    await articles.save(newer);

    const page = await articles.listPublished({ language: "ar", sectionId: sectionA, tagId: tagA, types: ["news"], page: 1, pageSize: 50 });
    const ours = page.items.filter((row) => [older.id, newer.id].includes(row.article.id));
    expect(ours.map((row) => row.article.id)).toEqual([newer.id, older.id]);
    expect(ours[0]?.snapshot.title).toBe(`Listed newer ${run}`);
    expect(ours[0]?.translation.props.copy.title).toBe("not published yet");
    expect((await articles.listPublished({ language: "en", sectionId: sectionA, page: 1, pageSize: 50 })).items.some((row) => row.article.id === newer.id)).toBe(false);
    expect((await articles.listPublished({ language: "ar", types: ["opinion"], tagId: tagA, page: 1, pageSize: 50 })).items.some((row) => row.article.id === newer.id)).toBe(false);
    // Spec 06's ArticlesForBrief: only given ids, and a headline search in any case.
    expect((await articles.listPublished({ language: "ar", ids: [older.id], page: 1, pageSize: 50 })).items.map((row) => row.article.id)).toEqual([older.id]);
    expect((await articles.listPublished({ language: "ar", q: `LISTED OLDER ${run}`, page: 1, pageSize: 50 })).items.map((row) => row.article.id)).toEqual([older.id]);
  });

  it("stores preview links by token hash, lists active ones, revokes and cleans expired ones", async () => {
    const article = newArticle(`Preview ${run}`);
    await articles.save(article);
    const translationId = article.translation("ar").props.id;
    const links = new PrismaPreviewLinkRepository(prisma);
    const live = { id: ids.newId(), translationId, tokenHash: `hash-live-${run}`, expiresAt: new Date(now.getTime() + 3_600_000), createdBy: userId, createdAt: now };
    const old = { id: ids.newId(), translationId, tokenHash: `hash-old-${run}`, expiresAt: new Date(now.getTime() - 9 * 86_400_000), createdBy: userId, createdAt: now };
    await links.add(live);
    await links.add(old);
    expect((await links.findByTokenHash(`hash-live-${run}`))?.id).toBe(live.id);
    expect((await links.listActive(translationId, now)).map((l) => l.id)).toEqual([live.id]);
    expect((await articles.findByTranslationId(translationId))?.id).toBe(article.id);
    expect(await links.deleteExpiredBefore(new Date(now.getTime() - 7 * 86_400_000))).toBeGreaterThanOrEqual(1);
    expect(await links.delete(live.id, translationId)).toBe(true);
    expect(await links.delete(live.id, translationId)).toBe(false);
  });

  it("refuses a save from a stale copy (two requests at once) and lets lock renewals through", async () => {
    const article = newArticle(`Concurrent ${run}`);
    await articles.save(article);
    const first = (await articles.findById(article.id))!;
    const second = (await articles.findById(article.id))!;
    first.translation("ar").submit(userId, now);
    await articles.save(first);
    second.translation("ar").holdLock({ userId, userName: "T", token: "tab-x" }, now);
    await expect(articles.save(second)).rejects.toMatchObject({ code: "ARTICLE_CHANGED" });
    await articles.saveLock(second.translation("ar").props.id, second.translation("ar").props.lock);
    const stored = (await articles.findById(article.id))!;
    expect(stored.translation("ar").props).toMatchObject({ status: "ready_for_review", lock: { token: "tab-x" } });
  });
  it("saves an article's story files in order and answers the story-files module (spec 05 §2.12)", async () => {
    const fileIds = [ids.newId(), ids.newId(), ids.newId()];
    for (const [index, id] of fileIds.entries()) {
      await prisma.storyFile.create({ data: { id, nameAr: `ملف ${index} ${run}`, createdById: userId } });
    }
    try {
      const article = newArticle(`Files ${run}`);
      article.updateSettings({ storyFileIds: [fileIds[1]!, fileIds[0]!] }, now);
      await articles.save(article);
      expect((await articles.findById(article.id))?.props.storyFileIds).toEqual([fileIds[1], fileIds[0]]);

      article.updateSettings({ storyFileIds: [fileIds[0]!, fileIds[2]!] }, now);
      await articles.save(article);
      expect((await articles.findById(article.id))?.props.storyFileIds).toEqual([fileIds[0], fileIds[2]]);

      const links = await articles.storyFileLinks(fileIds);
      expect(links.get(fileIds[0]!)).toEqual([article.id]);
      expect(links.get(fileIds[1]!)).toEqual([]);

      const [facts] = await articles.factsFor([article.id, ids.newId()]);
      expect(facts).toMatchObject({ articleId: article.id, archived: false, translations: [{ language: "ar", status: "draft", published: false, title: `Files ${run}` }] });

      expect(await tx.run(() => articles.removeStoryFileLinks(fileIds[0]!))).toEqual([article.id]);
      expect((await articles.findById(article.id))?.props.storyFileIds).toEqual([fileIds[2]]);
      const positions = await prisma.articleStoryFile.findMany({ where: { articleId: article.id } });
      expect(positions.map((link) => link.position)).toEqual([1]);

      const filtered = await articles.listForDashboard({ storyFileId: fileIds[2]!, page: 1, pageSize: 10 });
      expect(filtered.items.map((a) => a.id)).toEqual([article.id]);
    } finally {
      await prisma.articleStoryFile.deleteMany({ where: { storyFileId: { in: fileIds } } });
      await prisma.storyFile.deleteMany({ where: { id: { in: fileIds } } });
    }
  });
});
