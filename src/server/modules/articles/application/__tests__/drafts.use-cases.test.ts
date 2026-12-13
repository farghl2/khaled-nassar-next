import { beforeEach, describe, expect, it } from "vitest";
import { MovableClock, RecordingAuditLog, SequentialIds } from "@/server/platform/testing/fakes";
import type { TransactionRunner } from "@/server/platform/database/transaction-runner.port";
import { ArticleEditorAssembler } from "../article-editor-view";
import { ChangeSlug } from "../change-slug.use-case";
import { CheckSlug } from "../check-slug.use-case";
import { CreateArticle } from "../create-article.use-case";
import { GetArticleForEditing } from "../get-article-for-editing.use-case";
import { HoldEditLock } from "../hold-edit-lock.use-case";
import { ListArticles } from "../list-articles.use-case";
import { NoArticleViews, type ArticleStoryFiles, type StoryFileRef } from "../ports/article-ports";
import { ReleaseEditLock } from "../release-edit-lock.use-case";
import { SaveVersion } from "../save-version.use-case";
import { SaveWorkingCopy } from "../save-working-copy.use-case";
import { ArticleSlugAvailability } from "../slug-availability";
import { UpdateArticleSettings } from "../update-article-settings.use-case";
import { AfterPublicChange } from "../after-public-change";
import { actorFor, FakeMedia, FakeRedirects, FakeTaxonomy, RecordingRefresh } from "./fakes/fake-ports";
import { InMemoryArticleRepository, InMemoryRevisionRepository } from "./fakes/in-memory-articles";

const passThrough: TransactionRunner = { run: (work) => work() };
const owner = actorFor("owner");
const writer = actorFor("writer");
const otherWriter = actorFor("writer", "u-writer-2");

describe("drafting articles (spec 03 §4, slice 2)", () => {
  let articles: InMemoryArticleRepository;
  let revisions: InMemoryRevisionRepository;
  let taxonomy: FakeTaxonomy;
  let media: FakeMedia;
  let audit: RecordingAuditLog;
  let clock: MovableClock;
  let editor: ArticleEditorAssembler;
  let slugs: ArticleSlugAvailability;
  let create: CreateArticle;

  beforeEach(() => {
    articles = new InMemoryArticleRepository();
    revisions = new InMemoryRevisionRepository();
    taxonomy = new FakeTaxonomy();
    media = new FakeMedia();
    audit = new RecordingAuditLog();
    clock = new MovableClock(new Date("2026-12-03T08:00:00Z"));
    editor = new ArticleEditorAssembler(taxonomy, media);
    slugs = new ArticleSlugAvailability(articles);
    create = new CreateArticle(articles, taxonomy, editor, audit, passThrough, new SequentialIds(), clock);
  });

  const save = () => new SaveWorkingCopy(articles, media, editor, passThrough, clock);
  const settings = () => new UpdateArticleSettings(articles, taxonomy, media, editor, audit, passThrough, clock);

  describe("CreateArticle", () => {
    it("creates one draft in the chosen language and audits it", async () => {
      const view = await create.execute(writer, { language: "ar", type: "news", sectionId: "s-1" });
      expect(view).toMatchObject({ originalLanguage: "ar", type: "news", sectionId: "s-1", slug: null, isLive: false });
      expect(view.translations[0]).toMatchObject({ language: "ar", status: "draft", workingVersion: 0 });
      expect(view.can).toMatchObject({ edit: true, publish: false, submit: true, archive: false, pinLeadStory: false });
      expect(view.translations[0]?.requirements.map((r) => r.code)).toEqual(["HEADLINE", "WHAT_HAPPENED", "FEATURED_IMAGE", "SLUG"]);
      expect(audit.actions()).toEqual(["article_created"]);
    });

    it("refuses an unknown section, breaking without permission, and people without draft", async () => {
      await expect(create.execute(writer, { language: "ar", sectionId: "s-9" })).rejects.toMatchObject({ code: "ARTICLE_SECTION_NOT_FOUND" });
      await expect(create.execute(writer, { language: "ar", type: "breaking" })).rejects.toMatchObject({ code: "PERMISSION_DENIED" });
      await expect(create.execute(actorFor("social"), { language: "ar" })).rejects.toMatchObject({ code: "PERMISSION_DENIED" });
    });
  });

  describe("GetArticleForEditing and ListArticles", () => {
    it("shows writers only their own articles; others get 404", async () => {
      const mine = await create.execute(writer, { language: "ar" });
      const theirs = await create.execute(otherWriter, { language: "en" });
      const get = new GetArticleForEditing(articles, editor);
      expect((await get.execute(writer, mine.id)).id).toBe(mine.id);
      await expect(get.execute(writer, theirs.id)).rejects.toMatchObject({ code: "ARTICLE_NOT_FOUND" });
      expect((await get.execute(actorFor("social"), theirs.id)).can.edit).toBe(false);
      await expect(get.execute(actorFor("analyst"), mine.id)).rejects.toMatchObject({ code: "PERMISSION_DENIED" });
      await expect(get.execute(owner, "missing")).rejects.toMatchObject({ code: "ARTICLE_NOT_FOUND" });

      const list = new ListArticles(articles, new NoArticleViews());
      const query = { page: 1, pageSize: 20 };
      expect((await list.execute(writer, query)).items.map((item) => item.id)).toEqual([mine.id]);
      const all = await list.execute(owner, { ...query, from: "2026-12-01", to: "2026-12-31" });
      expect(all.meta).toMatchObject({ total: 2, waitingForReview: 0, page: 1 });
      expect(all.items[0]).toMatchObject({ views7d: null, translations: [{ status: "draft" }] });
    });
  });

  describe("SaveWorkingCopy (autosave)", () => {
    it("saves text, bumps the version, counts words and returns the checks", async () => {
      const view = await create.execute(writer, { language: "ar", type: "news", sectionId: "s-1" });
      const result = await save().execute(writer, {
        id: view.id,
        language: "ar",
        baseVersion: 0,
        lockToken: "tab-1-token",
        patch: { title: "مجلس الأمة يقر قانون الإعلام", whatHappened: ["واحد", "اثنين"], body: [{ type: "image", mediaId: "m-ready" }] },
      });
      expect(result).toMatchObject({ workingVersion: 1, hasUnpublishedChanges: false });
      expect(result.requirements.map((r) => r.code)).toEqual(["FEATURED_IMAGE", "SLUG"]);
      expect(media.usage).toEqual([{ ownerType: "article_translation", ownerId: view.translations[0]!.id, role: "body", mediaIds: ["m-ready"] }]);
    });

    it("refuses a stale version, another tab, unknown media; allows a file still processing", async () => {
      const view = await create.execute(writer, { language: "ar" });
      const input = { id: view.id, language: "ar" as const, baseVersion: 0, lockToken: "tab-1-token", patch: { title: "x" } };
      await save().execute(writer, input);
      await expect(save().execute(writer, input)).rejects.toMatchObject({ code: "ARTICLE_EDIT_CONFLICT" });
      await expect(save().execute(writer, { ...input, baseVersion: 1, lockToken: "tab-2-token" })).rejects.toMatchObject({ code: "ARTICLE_OPENED_ELSEWHERE" });
      await expect(save().execute(writer, { ...input, baseVersion: 1, patch: { body: [{ type: "image", mediaId: "m-none" }] } })).rejects.toMatchObject({
        code: "ARTICLE_MEDIA_NOT_USABLE",
      });
      const processing = await save().execute(writer, { ...input, baseVersion: 1, patch: { body: [{ type: "gallery", mediaIds: ["m-processing", "m-ready"] }] } });
      expect(processing.requirements.map((r) => r.code)).toContain("MEDIA_READY");
      await expect(save().execute(otherWriter, { ...input, baseVersion: 2 })).rejects.toMatchObject({ code: "ARTICLE_NOT_FOUND" });
    });
  });

  describe("UpdateArticleSettings", () => {
    it("saves shared fields, keeps merged tags as the kept tag, records featured-image usage and warnings", async () => {
      const view = await create.execute(writer, { language: "ar" });
      taxonomy.merged.set("t-old", "t-1");
      const updated = await settings().execute(writer, view.id, { type: "analysis", sectionId: "s-1", tagIds: ["t-old", "t-2"], featuredImageId: "m-narrow" });
      expect(updated).toMatchObject({ type: "analysis", tagIds: ["t-1", "t-2"], featuredImageId: "m-narrow", warnings: ["FEATURED_IMAGE_TOO_NARROW"] });
      expect(updated.tags.map((tag) => tag.id)).toEqual(["t-1", "t-2"]);
      expect(updated.options.sections.map((section) => section.id)).toEqual(["s-1"]);
      expect(updated.translations[0]?.answerReadiness.items.find((i) => i.code === "ENTITY_TAG")?.ok).toBe(true);
      expect(media.usage.at(-1)).toMatchObject({ ownerType: "article", role: "featured_image", mediaIds: ["m-narrow"] });
      expect(audit.actions()).toContain("article_settings_changed");
      await settings().execute(writer, view.id, { featuredImageId: null });
      expect(media.usage.at(-1)?.mediaIds).toEqual([]);
    });

    it("maps unknown sections, tags and media to field errors, and guards breaking and live articles", async () => {
      const view = await create.execute(writer, { language: "ar" });
      await expect(settings().execute(writer, view.id, { sectionId: "s-9" })).rejects.toMatchObject({ code: "ARTICLE_SECTION_NOT_FOUND" });
      await expect(settings().execute(writer, view.id, { tagIds: ["t-9"] })).rejects.toMatchObject({ code: "ARTICLE_TAGS_NOT_FOUND", missingIds: ["t-9"] });
      await expect(settings().execute(writer, view.id, { featuredImageId: "m-audio" })).rejects.toMatchObject({ code: "ARTICLE_MEDIA_NOT_USABLE" });
      await expect(settings().execute(writer, view.id, { type: "breaking" })).rejects.toMatchObject({ code: "PERMISSION_DENIED" });

      const stored = (await articles.findById(view.id))!;
      stored.translation("ar").publish({ revisionId: "r", publisherId: "u-owner", now: clock.now() });
      await articles.save(stored);
      await expect(settings().execute(writer, view.id, { type: "news" })).rejects.toMatchObject({ code: "PERMISSION_DENIED" });
      await expect(settings().execute(owner, view.id, { type: "news", featuredImageId: "m-processing" })).resolves.toMatchObject({ type: "news" });
    });

    it("links story files, syncs their timelines and refreshes the pages of a live article (spec 05)", async () => {
      const synced: { articleId: string; storyFileIds: readonly string[] }[] = [];
      const ref = (id: string): StoryFileRef => ({ id, slug: id, nameAr: `ملف ${id}`, nameEn: null, status: "active" });
      const storyFiles: ArticleStoryFiles = {
        resolve: async (ids) => ids.map(ref),
        syncTimeline: async (articleId, storyFileIds) => {
          synced.push({ articleId, storyFileIds });
        },
        refs: async (ids) => ids.map(ref),
        countActive: async () => 2,
        context: async () => null,
      };
      const refresh = new RecordingRefresh();
      const withFiles = () =>
        new UpdateArticleSettings(articles, taxonomy, media, new ArticleEditorAssembler(taxonomy, media, storyFiles), audit, passThrough, clock, storyFiles, new AfterPublicChange(articles, refresh, clock));

      const view = await create.execute(writer, { language: "ar" });
      const before = await new GetArticleForEditing(articles, new ArticleEditorAssembler(taxonomy, media, storyFiles)).execute(writer, view.id);
      // Active files exist and none is linked yet.
      expect(before.translations[0]?.answerReadiness.items.find((i) => i.code === "STORY_FILE")?.ok).toBe(false);
      const linked = await withFiles().execute(writer, view.id, { storyFileIds: ["f-1"] });
      expect(linked).toMatchObject({ storyFileIds: ["f-1"], storyFiles: [{ id: "f-1", nameAr: "ملف f-1", status: "active" }] });
      expect(linked.translations[0]?.answerReadiness.items.find((i) => i.code === "STORY_FILE")?.ok).toBe(true);
      expect(synced).toEqual([{ articleId: view.id, storyFileIds: ["f-1"] }]);
      expect(refresh.calls).toEqual([]);

      const stored = (await articles.findById(view.id))!;
      stored.translation("ar").publish({ revisionId: "r", publisherId: "u-owner", now: clock.now() });
      await articles.save(stored);
      await withFiles().execute(owner, view.id, { storyFileIds: ["f-2"] });
      expect(refresh.calls.at(-1)).toEqual(expect.arrayContaining(["story-file:f-1", "story-file:f-2", "story-files:ar"]));
    });
  });

  describe("edit lock, versions and slugs", () => {
    it("holds and releases the lock per tab", async () => {
      const view = await create.execute(writer, { language: "ar" });
      const hold = new HoldEditLock(articles, clock);
      const { lockedUntil } = await hold.execute(writer, { id: view.id, language: "ar", lockToken: "tab-1-token" });
      expect(lockedUntil).toBe("2026-12-03T08:02:00.000Z");
      await expect(hold.execute(owner, { id: view.id, language: "ar", lockToken: "tab-9-token" })).rejects.toMatchObject({ code: "ARTICLE_OPENED_ELSEWHERE" });
      await new ReleaseEditLock(articles).execute(writer, { id: view.id, language: "ar", lockToken: "tab-1-token" });
      await expect(hold.execute(owner, { id: view.id, language: "ar", lockToken: "tab-9-token" })).resolves.toBeDefined();
      const view2 = new GetArticleForEditing(articles, editor);
      expect((await view2.execute(owner, view.id)).translations[0]?.lock).toMatchObject({ userName: "owner", mine: true });
    });

    it("saves draft versions numbered per language", async () => {
      const view = await create.execute(writer, { language: "ar" });
      const saveVersion = new SaveVersion(articles, revisions, audit, passThrough, new SequentialIds(), clock);
      expect(await saveVersion.execute(writer, { id: view.id, language: "ar", note: " first " })).toMatchObject({ version: 1, kind: "draft", note: "first" });
      expect((await saveVersion.execute(writer, { id: view.id, language: "ar" })).version).toBe(2);
      expect(revisions.rows[0]?.snapshot).toMatchObject({ title: "", slug: null, tagIds: [] });
      expect(audit.actions()).toContain("article_version_saved");
    });

    it("sets the slug before publishing, refuses taken slugs with a suggestion, and suggests in the check", async () => {
      const first = await create.execute(writer, { language: "ar" });
      const second = await create.execute(writer, { language: "ar" });
      const change = new ChangeSlug(articles, slugs, new FakeRedirects(), editor, new AfterPublicChange(articles, new RecordingRefresh(), clock), audit, passThrough, clock);
      expect((await change.execute(writer, { id: first.id, slug: "Media Law" })).slug).toBe("media-law");
      expect((await change.execute(writer, { id: first.id, slug: "media-law" })).slug).toBe("media-law");
      await expect(change.execute(writer, { id: second.id, slug: "media-law" })).rejects.toMatchObject({ code: "ARTICLE_SLUG_TAKEN", suggestion: "media-law-2" });
      await expect(change.execute(writer, { id: second.id, slug: "قانون" })).rejects.toMatchObject({ code: "ARTICLE_SLUG_INVALID" });

      const check = new CheckSlug(articles, slugs);
      expect(await check.execute(writer, { slug: "media-law" })).toEqual({ slug: "media-law", available: false, suggestion: "media-law-2" });
      expect(await check.execute(writer, { slug: "media-law", articleId: first.id })).toEqual({ slug: "media-law", available: true });

      const stored = (await articles.findById(first.id))!;
      stored.translation("ar").publish({ revisionId: "r", publisherId: "u-owner", now: clock.now() });
      await articles.save(stored);
      await expect(change.execute(owner, { id: first.id, slug: "other" })).rejects.toMatchObject({ code: "ARTICLE_SLUG_CHANGE_NOT_CONFIRMED" });
    });

    it("refuses changes to an archived article", async () => {
      const view = await create.execute(owner, { language: "ar" });
      const stored = (await articles.findById(view.id))!;
      stored.archive(clock.now());
      await articles.save(stored);
      const input = { id: view.id, language: "ar" as const, baseVersion: 0, lockToken: "tab-1-token", patch: { title: "x" } };
      await expect(save().execute(owner, input)).rejects.toMatchObject({ code: "ARTICLE_ARCHIVED" });
      await expect(new HoldEditLock(articles, clock).execute(owner, input)).rejects.toMatchObject({ code: "ARTICLE_ARCHIVED" });
      await expect(new SaveVersion(articles, revisions, audit, passThrough, new SequentialIds(), clock).execute(owner, input)).rejects.toMatchObject({
        code: "ARTICLE_ARCHIVED",
      });
    });
  });
});
