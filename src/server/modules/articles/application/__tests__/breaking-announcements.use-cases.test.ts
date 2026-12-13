import { beforeEach, describe, expect, it } from "vitest";
import type { TransactionRunner } from "@/server/platform/database/transaction-runner.port";
import { MovableClock, RecordingAuditLog, SequentialIds } from "@/server/platform/testing/fakes";
import { Article } from "../../domain/article";
import { applyPatch, EMPTY_COPY } from "../../domain/working-copy";
import { AfterPublicChange } from "../after-public-change";
import { ArchiveArticle } from "../archive-article.use-case";
import { ArticleEditorAssembler } from "../article-editor-view";
import { NoStoryFiles } from "../ports/article-ports";
import { PublishGate } from "../publish-gate";
import { PublishTranslation } from "../publish-translation.use-case";
import { UnpublishTranslation } from "../unpublish-translation.use-case";
import { UpdateArticleSettings } from "../update-article-settings.use-case";
import { actorFor, FakeMedia, FakeTaxonomy, RecordingBreaking, RecordingRefresh } from "./fakes/fake-ports";
import { InMemoryArticleRepository, InMemoryChecklistQuestionRepository, InMemoryRevisionRepository, SAFE_ANSWERS } from "./fakes/in-memory-articles";

const tx: TransactionRunner = { run: (work) => work() };
const owner = actorFor("owner", "u-owner");

/**
 * Spec 06 §2 "Changes in built modules", articles item 1: after commit, a breaking article that leaves the
 * site in a language tells the banner (`withdrawn`), with whoever made the change.
 */
describe("BreakingAnnouncements.withdrawn (spec 06, articles item 1)", () => {
  let revisions: InMemoryRevisionRepository;
  let articles: InMemoryArticleRepository;
  let audit: RecordingAuditLog;
  let clock: MovableClock;
  let editor: ArticleEditorAssembler;
  let after: AfterPublicChange;
  let breaking: RecordingBreaking;
  let media: FakeMedia;

  beforeEach(() => {
    revisions = new InMemoryRevisionRepository();
    articles = new InMemoryArticleRepository(revisions);
    audit = new RecordingAuditLog();
    clock = new MovableClock(new Date("2026-12-13T08:00:00Z"));
    media = new FakeMedia();
    editor = new ArticleEditorAssembler(new FakeTaxonomy(), media);
    after = new AfterPublicChange(articles, new RecordingRefresh(), clock);
    breaking = new RecordingBreaking();
  });

  /** Published as news in the languages, then made breaking in storage (the breaking checklist isn't what's tested). */
  async function live(id: string, languages: ("ar" | "en")[], type: "news" | "breaking" = "breaking") {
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
    const publish = new PublishTranslation(articles, revisions, new PublishGate(editor, new InMemoryChecklistQuestionRepository()), editor, after, new RecordingBreaking(), audit, tx, new SequentialIds(), clock);
    for (const language of languages) await publish.execute(owner, { id, language, checklist: SAFE_ANSWERS });
    const stored = (await articles.findById(id))!;
    stored.updateSettings({ type }, clock.now());
    await articles.save(stored);
  }

  it("unpublishing a breaking article withdraws it in that language, or in both when asked", async () => {
    await live("b1", ["ar", "en"]);
    const unpublish = new UnpublishTranslation(articles, editor, after, audit, tx, clock, breaking);

    await unpublish.execute(owner, { id: "b1", language: "en" });
    expect(breaking.withdrawals).toEqual([{ articleId: "b1", language: "en", actorId: "u-owner" }]);

    await live("b2", ["ar", "en"]);
    breaking.withdrawals = [];
    await unpublish.execute(owner, { id: "b2", language: "ar", alsoOtherLanguage: true });
    expect(breaking.withdrawals).toEqual([
      { articleId: "b2", language: "ar", actorId: "u-owner" },
      { articleId: "b2", language: "en", actorId: "u-owner" },
    ]);
  });

  it("unpublishing a news article withdraws nothing", async () => {
    await live("n1", ["ar"], "news");
    await new UnpublishTranslation(articles, editor, after, audit, tx, clock, breaking).execute(owner, { id: "n1", language: "ar" });
    expect(breaking.withdrawals).toEqual([]);
  });

  it("archiving a breaking article withdraws every language that was published; restoring withdraws nothing", async () => {
    await live("b3", ["ar", "en"]);
    await new UnpublishTranslation(articles, editor, after, audit, tx, clock).execute(owner, { id: "b3", language: "en" });
    const archive = new ArchiveArticle(articles, editor, after, audit, tx, clock, breaking);

    await archive.execute(owner, { id: "b3" });
    expect(breaking.withdrawals).toEqual([{ articleId: "b3", language: "ar", actorId: "u-owner" }]);

    await archive.execute(owner, { id: "b3", restore: true });
    expect(breaking.withdrawals).toHaveLength(1);
  });

  it("changing a live breaking article to another type withdraws its published languages", async () => {
    await live("b4", ["ar"]);
    const settings = new UpdateArticleSettings(articles, new FakeTaxonomy(), media, editor, audit, tx, clock, new NoStoryFiles(), after, breaking);

    await settings.execute(owner, "b4", { type: "breaking" });
    expect(breaking.withdrawals).toEqual([]);

    await settings.execute(owner, "b4", { type: "news" });
    expect(breaking.withdrawals).toEqual([{ articleId: "b4", language: "ar", actorId: "u-owner" }]);
  });
});
