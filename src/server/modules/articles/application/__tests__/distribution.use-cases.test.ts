import { beforeEach, describe, expect, it } from "vitest";
import type { TransactionRunner } from "@/server/platform/database/transaction-runner.port";
import { MovableClock, RecordingAuditLog, SequentialIds } from "@/server/platform/testing/fakes";
import { Article } from "../../domain/article";
import { applyPatch, EMPTY_COPY } from "../../domain/working-copy";
import { AfterPublicChange } from "../after-public-change";
import { ArticleEditorAssembler } from "../article-editor-view";
import { GetShareText } from "../get-share-text.use-case";
import { ListSectionOptions } from "../list-section-options.use-case";
import type { CardInput } from "../ports/article-ports";
import { PublishGate } from "../publish-gate";
import { QuickPublish, type QuickPublishInput } from "../quick-publish.use-case";
import { RenderShareCard } from "../render-share-card.use-case";
import { revisionOf } from "../revision-snapshot";
import { SetCardLine } from "../set-card-line.use-case";
import { ArticleSlugAvailability } from "../slug-availability";
import { actorFor, FakeMedia, FakeRedirects, FakeStaffNames, FakeTaxonomy, RecordingBreaking, RecordingRefresh } from "./fakes/fake-ports";
import { InMemoryArticleRepository, InMemoryChecklistQuestionRepository, InMemoryRevisionRepository, SAFE_ANSWERS } from "./fakes/in-memory-articles";

const tx: TransactionRunner = { run: (work) => work() };
const owner = actorFor("owner", "u-owner");
const BREAKING = SAFE_ANSWERS.filter((a) => ["q-amir", "q-sources", "q-named"].includes(a.questionId));
const SITE = "https://example.com";

describe("distribution and quick publish (spec 03 slice 7)", () => {
  let revisions: InMemoryRevisionRepository;
  let articles: InMemoryArticleRepository;
  let clock: MovableClock;
  let audit: RecordingAuditLog;
  let media: FakeMedia;
  let redirects: FakeRedirects;
  let breaking: RecordingBreaking;
  let submitted: string[][];
  let after: AfterPublicChange;

  beforeEach(() => {
    revisions = new InMemoryRevisionRepository();
    articles = new InMemoryArticleRepository(revisions);
    clock = new MovableClock(new Date("2026-12-03T08:00:00Z"));
    audit = new RecordingAuditLog();
    media = new FakeMedia();
    redirects = new FakeRedirects();
    breaking = new RecordingBreaking();
    submitted = [];
    after = new AfterPublicChange(articles, new RecordingRefresh(), clock, { submit: async (urls) => void submitted.push([...urls]) }, SITE);
  });

  const quick = () => {
    const editor = new ArticleEditorAssembler(new FakeTaxonomy(), media);
    return new QuickPublish(articles, revisions, new FakeTaxonomy(), media, new ArticleSlugAvailability(articles), redirects, new PublishGate(editor, new InMemoryChecklistQuestionRepository()), editor, after, breaking, audit, tx, new SequentialIds(), clock);
  };
  const input: QuickPublishInput = { clientId: "c-1", language: "ar", headline: "إغلاق الدائري السادس", twoLines: "  حتى الخميس  ", sectionId: "s-1", slug: "ring-road", checklist: BREAKING };

  describe("QuickPublish", () => {
    it("publishes breaking news with two lines as the first point, announces it and pings IndexNow", async () => {
      const { view, created } = await quick().execute(owner, input);
      expect(created).toBe(true);
      expect(view).toMatchObject({ type: "breaking", slug: "ring-road", isLive: true });
      expect(view.translations[0]?.copy.whatHappened).toEqual(["حتى الخميس"]);
      expect(breaking.calls).toEqual([{ articleId: view.id, language: "ar", actorId: "u-owner" }]);
      expect(submitted).toEqual([["https://example.com/ar/articles/ring-road"]]);
      expect(audit.actions()).toEqual(["article_quick_published"]);
    });

    it("never publishes twice: the same client id returns the first article", async () => {
      const first = await quick().execute(owner, input);
      const second = await quick().execute(owner, { ...input, headline: "retry" });
      expect(second).toMatchObject({ created: false, view: { id: first.view.id } });
      expect(articles.rows.size).toBe(1);
    });

    it("accepts an image still processing, refuses a wrong kind, an unknown section, taken or reserved slugs, and people without breaking", async () => {
      const { view } = await quick().execute(owner, { ...input, imageId: "m-processing" });
      expect(view.featuredImageId).toBe("m-processing");
      expect(media.usage.at(-1)).toMatchObject({ role: "featured_image", mediaIds: ["m-processing"] });
      await expect(quick().execute(owner, { ...input, clientId: "c-2", slug: "x2", imageId: "m-audio" })).rejects.toMatchObject({ code: "ARTICLE_MEDIA_NOT_USABLE" });
      await expect(quick().execute(owner, { ...input, clientId: "c-3", slug: "x3", sectionId: "s-9" })).rejects.toMatchObject({ code: "ARTICLE_SECTION_NOT_FOUND" });
      await expect(quick().execute(owner, { ...input, clientId: "c-4" })).rejects.toMatchObject({ code: "ARTICLE_SLUG_TAKEN", suggestion: "ring-road-2" });
      redirects.rows.set("/ar/articles/old-road", "/ar/articles/ring-road");
      await expect(quick().execute(owner, { ...input, clientId: "c-5", slug: "old-road" })).rejects.toMatchObject({ code: "ARTICLE_SLUG_RESERVED" });
      await expect(quick().execute(actorFor("editor"), { ...input, clientId: "c-6", slug: "x6" })).rejects.toMatchObject({ code: "PERMISSION_DENIED" });
      await expect(quick().execute(owner, { ...input, clientId: "c-7", slug: "x7", checklist: [] })).rejects.toMatchObject({ code: "ARTICLE_CHECKLIST_INCOMPLETE" });
    });
  });

  async function publishedArticle() {
    const article = Article.create({ id: "a1", translationId: "a1-ar", language: "ar", type: "news", sectionId: "s-1", createdBy: "u-owner", copy: applyPatch(EMPTY_COPY, { title: "عنوان", whatHappened: ["أول", "ثاني"] }), now: clock.now() });
    article.setSlug("media-law", clock.now());
    const revision = await revisions.add(revisionOf({ id: "r1", article, translation: article.translation("ar"), kind: "first_publish", createdBy: "u-owner", now: clock.now() }));
    article.translation("ar").publish({ revisionId: revision.id, publisherId: "u-owner", now: clock.now() });
    await articles.save(article);
  }

  it("GetShareText builds the WhatsApp text with the UTM link and card URLs; refuses drafts and people without shareCards or publish", async () => {
    await publishedArticle();
    const share = new GetShareText(articles, revisions, SITE);
    const result = await share.execute(actorFor("social"), { id: "a1", language: "ar" });
    expect(result.text).toBe("*عنوان*\n\n• أول\n• ثاني\n\nhttps://example.com/ar/articles/media-law?utm_source=whatsapp&utm_medium=channel&utm_campaign=media-law");
    expect(result.cards.portrait).toBe("https://example.com/ar/articles/media-law/card/portrait?v=r1");
    await expect(share.execute(actorFor("writer"), { id: "a1", language: "ar" })).rejects.toMatchObject({ code: "PERMISSION_DENIED" });
    const draft = Article.create({ id: "d1", translationId: "d1-ar", language: "ar", createdBy: "u-owner", now: clock.now() });
    await articles.save(draft);
    await expect(share.execute(owner, { id: "d1", language: "ar" })).rejects.toMatchObject({ code: "ARTICLE_STATUS_CONFLICT" });
  });

  it("SetCardLine saves the custom line; RenderShareCard leads with it, else the first point", async () => {
    await publishedArticle();
    const rendered: CardInput[] = [];
    const render = new RenderShareCard(articles, revisions, new FakeStaffNames(), { render: async (card) => (rendered.push(card), Buffer.from("png")) }, SITE);
    expect(await render.execute({ slug: "media-law", language: "ar", size: "portrait" })).toMatchObject({ revisionId: "r1" });
    expect(rendered[0]).toEqual({ size: "portrait", language: "ar", line: "أول", kicker: null, byline: "Khaled Nassar", link: "example.com" });
    expect(await new SetCardLine(articles, after, clock).execute(actorFor("social"), { id: "a1", language: "ar", line: " سطر خاص " })).toEqual({ cardLine: "سطر خاص" });
    await render.execute({ slug: "media-law", language: "ar", size: "landscape" });
    expect(rendered[1]?.line).toBe("سطر خاص");
    expect(await render.execute({ slug: "media-law", language: "en", size: "landscape" })).toBeNull();
    expect(await render.execute({ slug: "nope", language: "ar", size: "landscape" })).toBeNull();
    await expect(new SetCardLine(articles, after, clock).execute(actorFor("analyst"), { id: "a1", language: "ar", line: "x" })).rejects.toMatchObject({ code: "PERMISSION_DENIED" });
  });

  it("ListSectionOptions answers writers and breaking reporters, not analysts", async () => {
    const options = new ListSectionOptions(new FakeTaxonomy());
    expect(await options.execute(actorFor("writer"))).toEqual([{ id: "s-1", nameAr: "سياسة محلية", nameEn: "Local politics" }]);
    await expect(options.execute(actorFor("analyst"))).rejects.toMatchObject({ code: "PERMISSION_DENIED" });
  });
});
