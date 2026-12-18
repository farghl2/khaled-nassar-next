import { beforeEach, describe, expect, it } from "vitest";
import type { TransactionRunner } from "@/server/platform/database/transaction-runner.port";
import { MovableClock, RecordingAuditLog, SequentialIds } from "@/server/platform/testing/fakes";
import { Article } from "../../domain/article";
import { applyPatch, EMPTY_COPY } from "../../domain/working-copy";
import { ArticleEditorAssembler } from "../article-editor-view";
import { GetPublishedArticle } from "../get-published-article.use-case";
import { ReadableArticle } from "../readable-article";
import { ListChecklistQuestions } from "../list-checklist-questions.use-case";
import { ListPublishedArticles } from "../list-published-articles.use-case";
import { PublishTranslation } from "../publish-translation.use-case";
import { PublishGate } from "../publish-gate";
import { AfterPublicChange } from "../after-public-change";
import { refreshTagsFor } from "../refresh-tags";
import { ResolveArticlePath } from "../resolve-article-path.use-case";
import { actorFor, FakeMedia, FakeMediaSummaries, FakeRedirects, FakeStaffNames, FakeTaxonomy, RecordingBreaking, RecordingRefresh } from "./fakes/fake-ports";
import {
  InMemoryArticleRepository,
  InMemoryChecklistQuestionRepository,
  InMemoryCorrectionRepository,
  InMemoryRevisionRepository,
  SAFE_ANSWERS,
} from "./fakes/in-memory-articles";

const tx: TransactionRunner = { run: (work) => work() };
const owner = actorFor("owner", "u-owner");
const S1 = "00000000-0000-7000-8000-0000000000a1";
const T1 = "00000000-0000-7000-8000-0000000000b1";

describe("publishing and public reads (spec 03 §4, slice 3)", () => {
  let revisions: InMemoryRevisionRepository;
  let articles: InMemoryArticleRepository;
  let taxonomy: FakeTaxonomy;
  let summaries: FakeMediaSummaries;
  let refresh: RecordingRefresh;
  let breaking: RecordingBreaking;
  let audit: RecordingAuditLog;
  let clock: MovableClock;
  let ids: SequentialIds;
  let publish: PublishTranslation;
  let corrections: InMemoryCorrectionRepository;

  beforeEach(() => {
    revisions = new InMemoryRevisionRepository();
    articles = new InMemoryArticleRepository(revisions);
    taxonomy = new FakeTaxonomy();
    taxonomy.sections.set(S1, { id: S1, slug: "economy", nameAr: "اقتصاد", nameEn: "Economy" });
    taxonomy.tags.set(T1, { id: T1, slug: "oil", kind: "topic", nameAr: "النفط", nameEn: "Oil", wikidataId: "Q42" });
    summaries = new FakeMediaSummaries();
    summaries.add("m-ready");
    refresh = new RecordingRefresh();
    breaking = new RecordingBreaking();
    audit = new RecordingAuditLog();
    clock = new MovableClock(new Date("2026-12-03T08:00:00Z"));
    ids = new SequentialIds();
    corrections = new InMemoryCorrectionRepository();
    const editor = new ArticleEditorAssembler(taxonomy, new FakeMedia());
    publish = new PublishTranslation(articles, revisions, new PublishGate(editor, new InMemoryChecklistQuestionRepository()), editor, new AfterPublicChange(articles, refresh, clock), breaking, audit, tx, ids, clock);
  });

  async function readyArticle(id: string, options: { slug?: string; type?: "news" | "breaking"; at?: Date } = {}) {
    const article = Article.create({
      id,
      translationId: `${id}-ar`,
      language: "ar",
      type: options.type ?? "news",
      sectionId: S1,
      createdBy: "u-owner",
      copy: applyPatch(EMPTY_COPY, { title: `عنوان ${id}`, whatHappened: ["أول", "ثاني"], body: [{ type: "image", mediaId: "m-ready" }] }),
      now: options.at ?? clock.now(),
    });
    article.updateSettings({ featuredImageId: "m-ready", tagIds: [T1] }, clock.now());
    article.setSlug(options.slug ?? `slug-${id}`, clock.now());
    await articles.save(article);
    return article;
  }

  describe("PublishTranslation", () => {
    it("publishes with a first_publish version holding the answers, audits it and refreshes the pages", async () => {
      await readyArticle("a1");
      const view = await publish.execute(owner, { id: "a1", language: "ar", checklist: SAFE_ANSWERS });
      expect(view.translations[0]).toMatchObject({ status: "published", requirements: [] });
      expect(view.isLive).toBe(true);
      expect(revisions.rows[0]).toMatchObject({ kind: "first_publish", version: 1, riskyConfirmed: false });
      expect(revisions.rows[0]?.checklist).toHaveLength(5);
      expect(audit.entries[0]).toMatchObject({ action: "article_published", revisionId: revisions.rows[0]!.id });
      expect(refresh.calls[0]).toEqual(expect.arrayContaining(["article:a1", "article-slug:ar:slug-a1", `section:${S1}`, `tag:${T1}`, "articles:list:ar", "home:ar"]));
      expect(breaking.calls).toEqual([]);
    });

    it("refuses missing requirements, an incomplete or unconfirmed risky checklist, and people without publish", async () => {
      const article = await readyArticle("a2");
      article.props.slug = null;
      await articles.save(article);
      await expect(publish.execute(owner, { id: "a2", language: "ar", checklist: SAFE_ANSWERS })).rejects.toMatchObject({
        code: "ARTICLE_REQUIREMENTS_MISSING",
        fieldErrors: { slug: ["SLUG"] },
      });
      await readyArticle("a3");
      await expect(publish.execute(owner, { id: "a3", language: "ar", checklist: SAFE_ANSWERS.slice(1) })).rejects.toMatchObject({ code: "ARTICLE_CHECKLIST_INCOMPLETE" });
      const risky = SAFE_ANSWERS.map((answer) => (answer.questionId === "q-amir" ? { ...answer, answer: true } : answer));
      await expect(publish.execute(owner, { id: "a3", language: "ar", checklist: risky })).rejects.toMatchObject({ code: "ARTICLE_CHECKLIST_RISKY_NOT_CONFIRMED" });
      await publish.execute(owner, { id: "a3", language: "ar", checklist: risky, confirmRisky: true });
      expect(revisions.rows.at(-1)?.riskyConfirmed).toBe(true);
      await expect(publish.execute(actorFor("writer"), { id: "a3", language: "ar", checklist: SAFE_ANSWERS })).rejects.toMatchObject({ code: "PERMISSION_DENIED" });
      await expect(publish.execute(owner, { id: "a3", language: "ar", checklist: SAFE_ANSWERS })).rejects.toMatchObject({ code: "ARTICLE_STATUS_CONFLICT" });
    });

    it("approves an article waiting for review, records the reviewer, and announces breaking with the 3-question list", async () => {
      const article = await readyArticle("b1", { type: "breaking" });
      article.translation("ar").submit("u-writer", clock.now());
      await articles.save(article);
      const breakingAnswers = SAFE_ANSWERS.filter((a) => ["q-amir", "q-sources", "q-named"].includes(a.questionId));
      await publish.execute(owner, { id: "b1", language: "ar", checklist: breakingAnswers });
      expect((await articles.findById("b1"))?.translation("ar").props.reviewedBy).toBe("u-owner");
      expect(audit.actions()).toEqual(["article_approved_and_published"]);
      expect(breaking.calls).toEqual([{ articleId: "b1", language: "ar", actorId: "u-owner" }]);
      await readyArticle("b2", { type: "breaking" });
      await expect(publish.execute(actorFor("editor"), { id: "b2", language: "ar", checklist: breakingAnswers })).rejects.toMatchObject({ code: "PERMISSION_DENIED" });
    });

    it("marks the translation when the public refresh fails, without undoing the publish", async () => {
      await readyArticle("a4");
      refresh.ok = false;
      await publish.execute(owner, { id: "a4", language: "ar", checklist: SAFE_ANSWERS });
      const stored = (await articles.findById("a4"))!.translation("ar").props;
      expect(stored.status).toBe("published");
      expect(stored.refreshFailedAt).toEqual(clock.now());
    });
  });

  it("ListChecklistQuestions answers anyone who writes, publishes or prepares the brief", async () => {
    const list = new ListChecklistQuestions(new InMemoryChecklistQuestionRepository());
    expect((await list.execute(actorFor("writer"))).map((q) => q.id)).toContain("q-amir");
    // Spec 06 §2.10: the brief asks the breaking list.
    expect((await list.execute(actorFor("briefer"))).map((q) => q.id)).toContain("q-amir");
    await expect(list.execute(actorFor("analyst"))).rejects.toMatchObject({ code: "PERMISSION_DENIED" });
  });

  describe("public reads", () => {
    beforeEach(async () => {
      for (const [index, id] of ["p1", "p2", "p3"].entries()) {
        clock.advance(60_000);
        await readyArticle(id, { at: clock.now() });
        await publish.execute(owner, { id, language: "ar", checklist: SAFE_ANSWERS });
        void index;
      }
    });

    it("ListPublishedArticles: language, section, tag and types, newest first, paged, with cards from the published text", async () => {
      const list = new ListPublishedArticles(articles, summaries);
      const all = await list.execute({ language: "ar", sectionId: S1, tagId: T1, types: ["news"], page: 1, pageSize: 2 });
      expect(all.meta).toEqual({ page: 1, pageSize: 2, total: 3 });
      expect(all.items.map((card) => card.articleId)).toEqual(["p3", "p2"]);
      expect(all.items[0]).toMatchObject({ slug: "slug-p3", title: "عنوان p3", firstPoint: "أول", featuredImage: { mediaId: "m-ready", alt: "بديل" }, updatedAt: null });
      expect((await list.execute({ language: "ar", page: 3, pageSize: 2 })).items).toEqual([]);
      expect((await list.execute({ language: "en" })).meta.total).toBe(0);
      expect((await list.execute({ language: "ar", types: ["opinion"] })).meta.total).toBe(0);

      const stored = (await articles.findById("p1"))!;
      stored.translation("ar").saveCopy({ patch: { title: "unpublished edit" }, baseVersion: 0, lockToken: "tab-token-1", user: { id: "u", name: "u" }, now: clock.now() });
      stored.archive(clock.now());
      await articles.save(stored);
      expect((await list.execute({ language: "ar" })).items.map((card) => card.articleId)).toEqual(["p3", "p2"]);
    });

    it("ListPublishedArticles: only the given ids when asked, for the home page's lead story", async () => {
      const list = new ListPublishedArticles(articles, summaries);
      const picked = await list.execute({ language: "ar", ids: ["p1"], page: 1, pageSize: 1 });
      expect(picked.items.map((card) => card.articleId)).toEqual(["p1"]);
      expect(picked.items[0]).toMatchObject({ featuredImage: { mediaId: "m-ready" } });
      expect((await list.execute({ language: "ar", ids: ["missing"] })).items).toEqual([]);
    });

    it.each([
      [{ ids: Array.from({ length: 51 }, (_, i) => `id-${i}`) }, "ids"],
      [{ page: 0 }, "page"],
      [{ pageSize: 201 }, "pageSize"],
      [{ sectionId: "x" }, "sectionId"],
      [{ tagId: "x" }, "tagId"],
      [{ types: ["column" as "news"] }, "types"],
      [{ language: "fr" as "ar" }, "language"],
    ])("ListPublishedArticles refuses %o", async (input, field) => {
      await expect(new ListPublishedArticles(articles, summaries).execute({ language: "ar", ...input })).rejects.toMatchObject({
        code: "VALIDATION_FAILED",
        fieldErrors: { [field]: ["invalid"] },
      });
    });

    it("ResolveArticlePath: live, redirect, gone, missing", async () => {
      const redirects = new FakeRedirects();
      redirects.rows.set("/ar/articles/old-slug", "/ar/articles/slug-p1");
      const resolve = new ResolveArticlePath(articles, redirects);
      expect(await resolve.execute({ slug: "slug-p1", language: "ar" })).toEqual({ kind: "live", articleId: "p1" });
      expect(await resolve.execute({ slug: "old-slug", language: "ar" })).toEqual({ kind: "redirect", to: "/ar/articles/slug-p1" });
      expect(await resolve.execute({ slug: "never", language: "ar" })).toEqual({ kind: "missing" });
      expect(await resolve.execute({ slug: "slug-p1", language: "en" })).toEqual({ kind: "missing" });
      const stored = (await articles.findById("p2"))!;
      stored.translation("ar").unpublish(clock.now());
      await articles.save(stored);
      expect(await resolve.execute({ slug: "slug-p2", language: "ar" })).toEqual({ kind: "gone" });
      const archived = (await articles.findById("p3"))!;
      archived.archive(clock.now());
      await articles.save(archived);
      expect(await resolve.execute({ slug: "slug-p3", language: "ar" })).toEqual({ kind: "gone" });
    });

    it("GetPublishedArticle: published text, live shared fields, images, byline, corrections, other language", async () => {
      corrections.rows.push({ id: "c1", translationId: "p1-ar", revisionId: revisions.rows[0]!.id, description: "The date was wrong", correctedAt: clock.now(), createdBy: "u-owner" });
      const get = new GetPublishedArticle(articles, revisions, new ReadableArticle(corrections, taxonomy, summaries, new FakeStaffNames()));
      const view = await get.execute({ slug: "slug-p1", language: "ar" });
      expect(view).toMatchObject({
        articleId: "p1",
        title: "عنوان p1",
        metaTitle: "عنوان p1",
        metaDescription: "أول ثاني",
        section: { slug: "economy", name: "اقتصاد" },
        tags: [{ slug: "oil", name: "النفط", wikidataId: "Q42" }],
        authors: [{ name: "Khaled Nassar" }],
        featuredImage: { url: "https://media.example/m-ready.jpg", credit: "Reuters" },
        corrections: [{ description: "The date was wrong" }],
        otherLanguage: null,
      });
      expect(Object.keys(view!.images)).toEqual(["m-ready"]);
      expect(await get.execute({ slug: "slug-p1", language: "en" })).toBeNull();
      expect(await get.execute({ slug: "nope", language: "ar" })).toBeNull();

      const stored = (await articles.findById("p1"))!;
      stored.addTranslation({ id: "p1-en", language: "en", createdBy: "u-owner", now: clock.now() });
      stored.translation("en").publish({ revisionId: revisions.rows[0]!.id, publisherId: "u-owner", now: clock.now() });
      await articles.save(stored);
      expect((await get.execute({ slug: "slug-p1", language: "ar" }))?.otherLanguage).toEqual({ language: "en", slug: "slug-p1" });
      const en = await get.execute({ slug: "slug-p1", language: "en" });
      expect(en?.section.name).toBe("Economy");
    });
  });

  it("refresh tags include old and new sections and tags", () => {
    const article = Article.create({ id: "x", translationId: "x-ar", language: "ar", sectionId: "s-new", createdBy: "u", now: clock.now() });
    article.updateSettings({ tagIds: ["t-new"] }, clock.now());
    article.setSlug("media-law", clock.now());
    expect(refreshTagsFor(article, ["ar", "en"], { sectionId: "s-old", tagIds: ["t-old", "t-new"] })).toEqual([
      "article:x",
      "article-slug:ar:media-law",
      "article-slug:en:media-law",
      "section:s-new",
      "section:s-old",
      "tag:t-new",
      "tag:t-old",
      "articles:list:ar",
      "sitemap:ar",
      "feed:ar",
      "home:ar",
      "articles:list:en",
      "sitemap:en",
      "feed:en",
      "home:en",
    ]);
  });
});
