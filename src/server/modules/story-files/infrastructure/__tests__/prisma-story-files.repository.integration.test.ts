import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createPrismaClient } from "@/server/platform/database/prisma-client";
import { PrismaTransactionRunner } from "@/server/platform/database/prisma-transaction-runner";
import { UuidV7Generator } from "@/server/platform/ids/uuid-v7-generator";
import { KeyQuestion } from "../../domain/key-question";
import { StoryFile } from "../../domain/story-file";
import { TimelineEvent } from "../../domain/timeline-event";
import { PrismaKeyQuestionRepository } from "../prisma-key-question-repository";
import { PrismaStoryFileRepository } from "../prisma-story-file-repository";
import { PrismaTimelineEventRepository } from "../prisma-timeline-event-repository";

describe("story-files repositories (PostgreSQL)", () => {
  const prisma = createPrismaClient(process.env.DATABASE_URL ?? "");
  const ids = new UuidV7Generator();
  const files = new PrismaStoryFileRepository(prisma);
  const events = new PrismaTimelineEventRepository(prisma);
  const questions = new PrismaKeyQuestionRepository(prisma);
  const tx = new PrismaTransactionRunner(prisma);
  const run = ids.newId().slice(-8);
  const now = new Date("2026-12-04T10:00:00Z");
  let userId = "";
  let imageId = "";
  let articleId = "";
  let otherArticleId = "";
  const fileIds: string[] = [];

  const newFile = (word: string, overrides: Partial<Parameters<typeof StoryFile.create>[0]> = {}) => {
    const file = StoryFile.create({
      id: ids.newId(),
      nameAr: `ملف ${word} ${run}`,
      nameEn: `${word} file ${run}`,
      whereAr: "المجلس أقر القانون في المداولة الأولى.",
      slug: `${word}-${run}`,
      imageId,
      createdBy: userId,
      now,
      ...overrides,
    });
    fileIds.push(file.props.id);
    return file;
  };

  const newArticle = async () => {
    const id = ids.newId();
    await prisma.article.create({ data: { id, originalLanguage: "ar", createdById: userId } });
    return id;
  };

  beforeAll(async () => {
    const role = await prisma.role.findFirstOrThrow();
    userId = ids.newId();
    await prisma.appUser.create({ data: { id: userId, name: "Story file tester", email: `story-files-${userId}@example.com`, passwordHash: "x", roleId: role.id } });
    imageId = ids.newId();
    await prisma.media.create({
      data: {
        id: imageId,
        kind: "image",
        bucket: "public",
        status: "ready",
        originalKey: `test/${imageId}`,
        originalFileName: "file.jpg",
        mimeType: "image/jpeg",
        bytes: BigInt(1000),
        credit: "Test",
        uploadedBy: userId,
      },
    });
    articleId = await newArticle();
    otherArticleId = await newArticle();
  });

  afterAll(async () => {
    await prisma.storyFile.deleteMany({ where: { id: { in: fileIds } } });
    await prisma.article.deleteMany({ where: { createdById: userId } });
    await prisma.media.deleteMany({ where: { id: imageId } });
    await prisma.appUser.deleteMany({ where: { id: userId } });
    await prisma.$disconnect();
  });

  it("saves and loads every field of a file, by id, slug and ids", async () => {
    const file = newFile("round-trip", { descriptionAr: "وصف", whereEn: null });
    file.makePublic(now);
    file.markRefreshFailed(now);
    await files.save(file);

    expect((await files.findById(file.props.id))?.props).toEqual(file.props);
    expect((await files.findBySlug(file.props.slug!))?.props.id).toBe(file.props.id);
    expect((await files.findByIds([file.props.id, ids.newId()])).map((f) => f.props.id)).toEqual([file.props.id]);
    expect(await files.slugExists(file.props.slug!)).toBe(true);
    expect(await files.slugExists(file.props.slug!, file.props.id)).toBe(false);
  });

  it("lists active, then draft, then closed, filtered by status and normalised text, with paging", async () => {
    const draft = newFile("listdraft", { slug: null, nameAr: `الإسكان ${run}` });
    const active = newFile("listactive");
    const closed = newFile("listclosed");
    active.makePublic(now);
    closed.makePublic(now);
    closed.close(now);
    for (const file of [closed, draft, active]) await files.save(file);

    const all = await files.list({ text: run, page: 1, pageSize: 50 });
    const mine = all.items.filter((f) => [draft, active, closed].includes(f) || [draft.props.id, active.props.id, closed.props.id].includes(f.props.id));
    expect(mine.map((f) => f.props.status)).toEqual(["active", "draft", "closed"]);

    // "اسكان" matches "الإسكان": the article and hamza are normalised.
    const byName = await files.list({ text: `اسكان ${run}`, page: 1, pageSize: 50 });
    expect(byName.items.map((f) => f.props.id)).toEqual([draft.props.id]);

    const closedOnly = await files.list({ status: "closed", text: run, page: 1, pageSize: 50 });
    expect(closedOnly.items.map((f) => f.props.id)).toEqual([closed.props.id]);

    const firstPage = await files.list({ text: `list`, page: 1, pageSize: 1 });
    expect(firstPage.items).toHaveLength(1);
    expect(firstPage.total).toBeGreaterThanOrEqual(3);

    expect((await files.listPublic()).map((f) => f.props.id)).not.toContain(draft.props.id);
    expect(await files.countActive()).toBeGreaterThanOrEqual(1);
  });

  it("refuses a public file without slug or image, and a bad slug", async () => {
    const file = newFile("checks");
    await files.save(file);
    await expect(prisma.storyFile.update({ where: { id: file.props.id }, data: { status: "active", activatedAt: now, imageId: null } })).rejects.toThrow();
    await expect(prisma.storyFile.update({ where: { id: file.props.id }, data: { slug: "Bad Slug" } })).rejects.toThrow();
    await expect(prisma.storyFile.update({ where: { id: file.props.id }, data: { nameAr: null, nameEn: null } })).rejects.toThrow();
  });

  it("saves manual and linked events, one linked event per article per file", async () => {
    const file = newFile("timeline");
    await files.save(file);
    const manual = TimelineEvent.createManual({
      id: ids.newId(),
      storyFileId: file.props.id,
      eventDate: "2026-12-01",
      textAr: "المجلس يقر القانون",
      sourceAr: "الجريدة الرسمية",
      sourceUrl: "https://example.com/gazette",
      isKey: true,
      position: 1,
      createdBy: userId,
      now,
    });
    const linked = TimelineEvent.createLinked({ id: ids.newId(), storyFileId: file.props.id, articleId, position: 1, createdBy: userId, now });
    await events.save(manual);
    await events.save(linked);

    expect((await events.findById(manual.props.id))?.props).toEqual(manual.props);
    expect((await events.findById(linked.props.id))?.props).toEqual(linked.props);
    expect((await events.listForFile(file.props.id)).map((e) => e.props.id).sort()).toEqual([manual.props.id, linked.props.id].sort());
    expect((await events.findLinked(articleId)).map((e) => e.props.id)).toEqual([linked.props.id]);

    const twice = TimelineEvent.createLinked({ id: ids.newId(), storyFileId: file.props.id, articleId, position: 2, createdBy: userId, now });
    await expect(events.save(twice)).rejects.toThrow();

    manual.moveTo(5, now);
    await events.savePositions([manual]);
    expect((await events.findById(manual.props.id))?.props.position).toBe(5);

    await events.deleteLinked(articleId, [file.props.id]);
    expect(await events.findLinked(articleId)).toEqual([]);
    await events.delete(manual.props.id);
    expect(await events.listForFile(file.props.id)).toEqual([]);
  });

  it("saves questions, reorders them in one transaction and keeps the supporting article", async () => {
    const file = newFile("questions");
    await files.save(file);
    const ask = (existingCount: number, supportingArticleId = articleId) =>
      KeyQuestion.create({
        id: ids.newId(),
        storyFileId: file.props.id,
        questionAr: `سؤال رقم ${existingCount + 1}؟`,
        answerAr: "جواب مباشر في جملة واحدة واضحة.",
        supportingArticleId,
        existingCount,
        now,
      });
    const first = ask(0);
    const second = ask(1, otherArticleId);
    await questions.save(first);
    await questions.save(second);
    expect((await questions.findById(first.props.id))?.props).toEqual(first.props);
    expect(await questions.countForFile(file.props.id)).toBe(2);

    KeyQuestion.reorder([first, second], [second.props.id, first.props.id], now);
    await tx.run(() => questions.saveOrder([first, second]));
    expect((await questions.listForFile(file.props.id)).map((q) => q.props.id)).toEqual([second.props.id, first.props.id]);

    await expect(prisma.article.delete({ where: { id: otherArticleId } })).rejects.toThrow();

    await questions.delete(second.props.id);
    expect(await questions.countForFile(file.props.id)).toBe(1);
  });

  it("deletes a draft with its events and questions", async () => {
    const file = newFile("deleted", { slug: null });
    await files.save(file);
    await events.save(
      TimelineEvent.createManual({ id: ids.newId(), storyFileId: file.props.id, eventDate: "2026-12-01", textAr: "حدث", sourceAr: "مصدر", position: 1, createdBy: userId, now }),
    );
    await questions.save(
      KeyQuestion.create({
        id: ids.newId(),
        storyFileId: file.props.id,
        questionAr: "سؤال واضح؟",
        answerAr: "جواب مباشر في جملة واحدة واضحة.",
        supportingArticleId: articleId,
        existingCount: 0,
        now,
      }),
    );

    await files.delete(file.props.id);
    expect(await files.findById(file.props.id)).toBeNull();
    expect(await events.listForFile(file.props.id)).toEqual([]);
    expect(await questions.listForFile(file.props.id)).toEqual([]);
  });
});
