import { beforeEach, describe, expect, it } from "vitest";
import type { TransactionRunner } from "@/server/platform/database/transaction-runner.port";
import { MovableClock, RecordingAuditLog, SequentialIds } from "@/server/platform/testing/fakes";
import { Article } from "../../domain/article";
import { applyPatch, EMPTY_COPY } from "../../domain/working-copy";
import { AfterPublicChange } from "../after-public-change";
import { ArchiveArticle } from "../archive-article.use-case";
import { ArticleEditorAssembler } from "../article-editor-view";
import { ChangeSlug } from "../change-slug.use-case";
import { DuplicateArticle } from "../duplicate-article.use-case";
import { GetRevision } from "../get-revision.use-case";
import { ListRevisions } from "../list-revisions.use-case";
import { MarkTranslationUpToDate } from "../mark-translation-up-to-date.use-case";
import { PublishChanges } from "../publish-changes.use-case";
import { PublishGate } from "../publish-gate";
import { PublishTranslation } from "../publish-translation.use-case";
import { RestoreRevision } from "../restore-revision.use-case";
import { ListPublishedCorrections } from "../list-published-corrections.use-case";
import { RewordCorrection } from "../reword-correction.use-case";
import { ArticleSlugAvailability } from "../slug-availability";
import { UnpublishTranslation } from "../unpublish-translation.use-case";
import { actorFor, FakeMedia, FakeRedirects, FakeTaxonomy, RecordingBreaking, RecordingRefresh } from "./fakes/fake-ports";
import {
  InMemoryArticleRepository,
  InMemoryChecklistQuestionRepository,
  InMemoryCorrectionRepository,
  InMemoryRevisionRepository,
  SAFE_ANSWERS,
} from "./fakes/in-memory-articles";

const tx: TransactionRunner = { run: (work) => work() };
const owner = actorFor("owner", "u-owner");
const editorActor = actorFor("editor", "u-editor");

describe("changes to live articles (spec 03 §4, slice 4)", () => {
  let revisions: InMemoryRevisionRepository;
  let articles: InMemoryArticleRepository;
  let corrections: InMemoryCorrectionRepository;
  let refresh: RecordingRefresh;
  let audit: RecordingAuditLog;
  let clock: MovableClock;
  let ids: SequentialIds;
  let media: FakeMedia;
  let editor: ArticleEditorAssembler;
  let after: AfterPublicChange;
  let gate: PublishGate;

  beforeEach(() => {
    revisions = new InMemoryRevisionRepository();
    articles = new InMemoryArticleRepository(revisions);
    corrections = new InMemoryCorrectionRepository(articles);
    refresh = new RecordingRefresh();
    audit = new RecordingAuditLog();
    clock = new MovableClock(new Date("2026-12-03T08:00:00Z"));
    ids = new SequentialIds();
    media = new FakeMedia();
    editor = new ArticleEditorAssembler(new FakeTaxonomy(), media);
    after = new AfterPublicChange(articles, refresh, clock);
    gate = new PublishGate(editor, new InMemoryChecklistQuestionRepository());
  });

  const publishUseCase = () => new PublishTranslation(articles, revisions, gate, editor, after, new RecordingBreaking(), audit, tx, ids, clock);
  const changes = () => new PublishChanges(articles, revisions, corrections, gate, editor, after, audit, tx, ids, clock);

  async function live(id: string, languages: ("ar" | "en")[] = ["ar"]) {
    const article = Article.create({
      id,
      translationId: `${id}-ar`,
      language: "ar",
      type: "news",
      sectionId: "s-1",
      createdBy: "u-owner",
      copy: applyPatch(EMPTY_COPY, { title: "عنوان", whatHappened: ["أ", "ب"], body: [{ type: "image", mediaId: "m-ready" }] }),
      now: clock.now(),
    });
    article.updateSettings({ featuredImageId: "m-ready", tagIds: ["t-1"] }, clock.now());
    article.setSlug(`slug-${id}`, clock.now());
    if (languages.includes("en")) {
      article.addTranslation({ id: `${id}-en`, language: "en", createdBy: "u-owner", now: clock.now() }).restoreCopy(applyPatch(EMPTY_COPY, { title: "Title", whatHappened: ["a", "b"] }), clock.now());
    }
    await articles.save(article);
    for (const language of languages) await publishUseCase().execute(owner, { id, language, checklist: SAFE_ANSWERS });
    return article;
  }

  async function edit(id: string, language: "ar" | "en", title: string) {
    const article = (await articles.findById(id))!;
    const translation = article.translation(language);
    translation.saveCopy({ patch: { title }, baseVersion: translation.props.workingVersion, lockToken: "tab-token-1", user: { id: "u-owner", name: "o" }, now: clock.now() });
    await articles.save(article);
  }

  describe("PublishChanges", () => {
    it("a minor fix moves the published version but not the Updated time, and asks no checklist", async () => {
      await live("a1");
      await edit("a1", "ar", "عنوان مصحح");
      clock.advance(60_000);
      const view = await changes().execute(owner, { id: "a1", language: "ar", kind: "minor" });
      expect(view.translations[0]).toMatchObject({ visibleUpdatedAt: null, hasUnpublishedChanges: false });
      expect(revisions.rows.at(-1)).toMatchObject({ kind: "minor", checklist: [] });
      expect(audit.actions()).toContain("article_minor_fix_published");
    });

    it("an update moves the Updated time, asks the checklist, and flags the other language when the original changed", async () => {
      await live("a2", ["ar", "en"]);
      await edit("a2", "ar", "تحديث");
      clock.advance(60_000);
      await expect(changes().execute(owner, { id: "a2", language: "ar", kind: "update" })).rejects.toMatchObject({ code: "ARTICLE_CHECKLIST_INCOMPLETE" });
      const view = await changes().execute(owner, { id: "a2", language: "ar", kind: "update", checklist: SAFE_ANSWERS });
      const [ar, en] = view.translations;
      expect(ar?.visibleUpdatedAt).toBe(clock.now().toISOString());
      expect(en?.originalChangedAt).toBe(clock.now().toISOString());
      expect(refresh.calls.at(-1)).toContain("article:a2");
    });

    it("a correction needs `corrections` and a description, and records a correction", async () => {
      await live("a3");
      await edit("a3", "ar", "تصحيح");
      await expect(changes().execute(owner, { id: "a3", language: "ar", kind: "correction", correctionDescription: "short", checklist: SAFE_ANSWERS })).rejects.toMatchObject({
        code: "ARTICLE_CORRECTION_DESCRIPTION_REQUIRED",
      });
      const noCorrections = { ...editorActor, permissions: new Set([...editorActor.permissions].filter((p) => p !== "corrections")) };
      await expect(changes().execute(noCorrections, { id: "a3", language: "ar", kind: "correction", correctionDescription: "The date was wrong", checklist: SAFE_ANSWERS })).rejects.toMatchObject({
        code: "PERMISSION_DENIED",
      });
      await changes().execute(editorActor, { id: "a3", language: "ar", kind: "correction", correctionDescription: "  The date was wrong  ", checklist: SAFE_ANSWERS });
      expect(corrections.rows).toEqual([expect.objectContaining({ description: "The date was wrong", translationId: "a3-ar", revisionId: revisions.rows.at(-1)!.id })]);
      // The corrections log (spec 08 §2.18) lists it in the article's language only.
      const log = new ListPublishedCorrections(corrections);
      expect(await log.execute({ language: "ar", page: 1, pageSize: 20 })).toMatchObject({ total: 1, items: [{ description: "The date was wrong", articleSlug: expect.any(String) }] });
      expect((await log.execute({ language: "en", page: 1, pageSize: 20 })).total).toBe(0);
    });

    it("refuses an unchanged or not-published translation", async () => {
      await live("a4");
      await expect(changes().execute(owner, { id: "a4", language: "ar", kind: "minor" })).rejects.toMatchObject({ code: "ARTICLE_STATUS_CONFLICT" });
      const draft = Article.create({ id: "d1", translationId: "d1-ar", language: "ar", createdBy: "u-owner", now: clock.now() });
      await articles.save(draft);
      await expect(changes().execute(owner, { id: "d1", language: "ar", kind: "minor" })).rejects.toMatchObject({ code: "ARTICLE_STATUS_CONFLICT" });
    });
  });

  describe("unpublish, republish, archive, restore", () => {
    it("unpublishes one language, or both on request, and republishes with an update version", async () => {
      await live("b1", ["ar", "en"]);
      const unpublish = new UnpublishTranslation(articles, editor, after, audit, tx, clock);
      expect((await unpublish.execute(owner, { id: "b1", language: "ar" })).translations.map((t) => t.status)).toEqual(["unpublished", "published"]);
      await publishUseCase().execute(owner, { id: "b1", language: "ar", checklist: SAFE_ANSWERS });
      expect(revisions.rows.at(-1)?.kind).toBe("update");
      expect(audit.actions()).toContain("article_republished");
      const both = await unpublish.execute(owner, { id: "b1", language: "en", alsoOtherLanguage: true });
      expect(both.translations.map((t) => t.status)).toEqual(["unpublished", "unpublished"]);
      await expect(unpublish.execute(actorFor("writer"), { id: "b1", language: "ar" })).rejects.toMatchObject({ code: "PERMISSION_DENIED" });
    });

    it("archives (needs delete), taking everything offline, and restores", async () => {
      await live("b2");
      const archive = new ArchiveArticle(articles, editor, after, audit, tx, clock);
      await expect(archive.execute(editorActor, { id: "b2" })).rejects.toMatchObject({ code: "PERMISSION_DENIED" });
      const archived = await archive.execute(owner, { id: "b2" });
      expect(archived).toMatchObject({ archivedAt: clock.now().toISOString(), isLive: false });
      expect(refresh.calls.at(-1)).toContain("article:b2");
      const restored = await archive.execute(owner, { id: "b2", restore: true });
      expect(restored.archivedAt).toBeNull();
      expect(restored.translations[0]?.status).toBe("unpublished");
      expect(audit.actions()).toEqual(expect.arrayContaining(["article_archived", "article_restored"]));
    });

    it("marks the translations when the refresh fails, and clears the mark on the next success", async () => {
      await live("b3");
      refresh.ok = false;
      await edit("b3", "ar", "x");
      await changes().execute(owner, { id: "b3", language: "ar", kind: "minor" });
      expect((await articles.findById("b3"))!.translation("ar").props.refreshFailedAt).toEqual(clock.now());
      refresh.ok = true;
      await edit("b3", "ar", "y");
      await changes().execute(owner, { id: "b3", language: "ar", kind: "minor" });
      expect((await articles.findById("b3"))!.translation("ar").props.refreshFailedAt).toBeNull();
    });
  });

  describe("versions and corrections", () => {
    it("lists, gets and restores a version (saving the current copy first)", async () => {
      await live("c1");
      await edit("c1", "ar", "نسخة جديدة");
      const list = await new ListRevisions(articles, revisions).execute(owner, { id: "c1", language: "ar" });
      expect(list.map((r) => r.version)).toEqual([1]);
      const first = await new GetRevision(articles, revisions).execute(owner, { id: "c1", language: "ar", revisionId: list[0]!.id });
      expect(first.snapshot.title).toBe("عنوان");
      await expect(new GetRevision(articles, revisions).execute(owner, { id: "c1", language: "ar", revisionId: "nope" })).rejects.toMatchObject({ code: "ARTICLE_NOT_FOUND" });

      const view = await new RestoreRevision(articles, revisions, editor, audit, tx, ids, clock).execute(owner, { id: "c1", language: "ar", revisionId: first.id });
      expect(view.translations[0]).toMatchObject({ copy: { title: "عنوان" }, hasUnpublishedChanges: true, status: "published" });
      expect(revisions.rows.at(-1)).toMatchObject({ kind: "draft", note: "before restore", snapshot: expect.objectContaining({ title: "نسخة جديدة" }) });
      await expect(new RestoreRevision(articles, revisions, editor, audit, tx, ids, clock).execute(owner, { id: "c1", language: "ar", revisionId: "nope" })).rejects.toMatchObject({ code: "ARTICLE_NOT_FOUND" });
    });

    it("rewords a correction, keeping the old wording in the audit log", async () => {
      await live("c2");
      corrections.rows.push({ id: "corr-1", translationId: "c2-ar", revisionId: "r", description: "The date was wrong", correctedAt: clock.now(), createdBy: "u-owner" });
      const reword = new RewordCorrection(articles, corrections, after, audit, tx);
      expect(await reword.execute(owner, { articleId: "c2", language: "ar", correctionId: "corr-1", description: "The date in the second paragraph was wrong" })).toMatchObject({
        description: "The date in the second paragraph was wrong",
      });
      expect(audit.entries.find((entry) => entry.action === "article_correction_reworded")?.details).toMatchObject({ before: "The date was wrong" });
      await expect(reword.execute(owner, { articleId: "c2", language: "ar", correctionId: "corr-1", description: "short" })).rejects.toMatchObject({ code: "ARTICLE_CORRECTION_DESCRIPTION_REQUIRED" });
      await expect(reword.execute(owner, { articleId: "c2", language: "ar", correctionId: "x", description: "Long enough text" })).rejects.toMatchObject({ code: "ARTICLE_NOT_FOUND" });
    });

    it("marks a flagged translation as up to date", async () => {
      await live("c3", ["ar", "en"]);
      const stored = (await articles.findById("c3"))!;
      stored.translation("en").flagDrift(clock.now());
      await articles.save(stored);
      const view = await new MarkTranslationUpToDate(articles, editor, clock).execute(owner, { id: "c3", language: "en" });
      expect(view.translations[1]?.originalChangedAt).toBeNull();
    });
  });

  describe("slug changes after publishing (F-J06) and duplicates", () => {
    it("needs publish and a confirmation, redirects both old URLs, refuses reserved slugs, allows taking back its own", async () => {
      await live("e1");
      await live("e2");
      const redirects = new FakeRedirects();
      const change = new ChangeSlug(articles, new ArticleSlugAvailability(articles, (slug) => redirects.isReserved(slug)), redirects, editor, after, audit, tx, clock);
      await expect(change.execute(owner, { id: "e1", slug: "new-slug" })).rejects.toMatchObject({ code: "ARTICLE_SLUG_CHANGE_NOT_CONFIRMED" });
      await expect(change.execute(actorFor("writer", "u-owner"), { id: "e1", slug: "new-slug", confirmRedirect: true })).rejects.toMatchObject({ code: "PERMISSION_DENIED" });
      await change.execute(owner, { id: "e1", slug: "new-slug", confirmRedirect: true });
      expect(redirects.rows.get("/ar/articles/slug-e1")).toBe("/ar/articles/new-slug");
      expect(redirects.rows.get("/en/articles/slug-e1")).toBe("/en/articles/new-slug");
      expect(refresh.calls.at(-1)).toEqual(expect.arrayContaining(["article-slug:ar:slug-e1", "article-slug:en:new-slug"]));

      await expect(change.execute(owner, { id: "e2", slug: "slug-e1", confirmRedirect: true })).rejects.toMatchObject({ code: "ARTICLE_SLUG_RESERVED" });
      await expect(change.execute(owner, { id: "e2", slug: "new-slug", confirmRedirect: true })).rejects.toMatchObject({ code: "ARTICLE_SLUG_TAKEN", suggestion: "new-slug-2" });
      redirects.rows.set("/ar/articles/slug-e1", "/ar/articles/new-slug");
      await expect(change.execute(owner, { id: "e1", slug: "slug-e1", confirmRedirect: true })).resolves.toMatchObject({ slug: "slug-e1" });
    });

    it("duplicates as a draft: same text and shared fields, no slug, no versions, media usage recorded", async () => {
      await live("f1", ["ar", "en"]);
      const view = await new DuplicateArticle(articles, editor, media, audit, tx, ids, clock).execute(editorActor, "f1");
      expect(view).toMatchObject({ slug: null, type: "news", sectionId: "s-1", tagIds: ["t-1"], featuredImageId: "m-ready", isLive: false });
      expect(view.translations.map((t) => [t.language, t.status, t.copy.title])).toEqual([["ar", "draft", "عنوان"], ["en", "draft", "Title"]]);
      expect(media.usage.map((u) => u.role)).toEqual(["featured_image", "body"]);
      expect(audit.actions()).toContain("article_duplicated");
    });
  });
});
