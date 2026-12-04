import { beforeEach, describe, expect, it } from "vitest";
import type { TransactionRunner } from "@/server/platform/database/transaction-runner.port";
import { MovableClock, RecordingAuditLog, SequentialIds } from "@/server/platform/testing/fakes";
import { Article } from "../../domain/article";
import { applyPatch, EMPTY_COPY } from "../../domain/working-copy";
import { AddTranslation } from "../add-translation.use-case";
import { ArticleEditorAssembler } from "../article-editor-view";
import { ListPublishedArticles } from "../list-published-articles.use-case";
import { ListRelatedArticles } from "../list-related-articles.use-case";
import { revisionOf } from "../revision-snapshot";
import { actorFor, FakeMedia, FakeMediaSummaries, FakeTaxonomy } from "./fakes/fake-ports";
import { InMemoryArticleRepository, InMemoryRevisionRepository } from "./fakes/in-memory-articles";

const tx: TransactionRunner = { run: (work) => work() };
const S1 = "00000000-0000-7000-8000-0000000000a1";
const S2 = "00000000-0000-7000-8000-0000000000a2";
const T = (n: number) => `00000000-0000-7000-8000-0000000000b${n}`;

describe("translations and related articles (spec 03 slice 5)", () => {
  let revisions: InMemoryRevisionRepository;
  let articles: InMemoryArticleRepository;
  let clock: MovableClock;
  let audit: RecordingAuditLog;

  beforeEach(() => {
    revisions = new InMemoryRevisionRepository();
    articles = new InMemoryArticleRepository(revisions);
    clock = new MovableClock(new Date("2026-12-03T08:00:00Z"));
    audit = new RecordingAuditLog();
  });

  async function published(id: string, sectionId: string, tagIds: string[]) {
    clock.advance(60_000);
    const article = Article.create({ id, translationId: `${id}-ar`, language: "ar", type: "news", sectionId, createdBy: "u-owner", copy: applyPatch(EMPTY_COPY, { title: id }), now: clock.now() });
    article.updateSettings({ tagIds }, clock.now());
    article.setSlug(`slug-${id}`, clock.now());
    const revision = await revisions.add(revisionOf({ id: `${id}-r`, article, translation: article.translation("ar"), kind: "first_publish", createdBy: "u-owner", now: clock.now() }));
    article.translation("ar").publish({ revisionId: revision.id, publisherId: "u-owner", now: clock.now() });
    await articles.save(article);
    return article;
  }

  it("AddTranslation creates an empty linked draft sharing the slug, and needs translate", async () => {
    await published("x1", S1, [T(1)]);
    const add = new AddTranslation(articles, new ArticleEditorAssembler(new FakeTaxonomy(), new FakeMedia()), audit, tx, new SequentialIds(), clock);
    const view = await add.execute(actorFor("owner"), { id: "x1", language: "en" });
    expect(view.slug).toBe("slug-x1");
    expect(view.translations.map((t) => [t.language, t.status, t.copy.title])).toEqual([["ar", "published", "x1"], ["en", "draft", ""]]);
    expect(audit.actions()).toEqual(["article_translation_added"]);
    await expect(add.execute(actorFor("owner"), { id: "x1", language: "en" })).rejects.toMatchObject({ code: "ARTICLE_TRANSLATION_EXISTS" });
    await expect(add.execute(actorFor("writer"), { id: "x1", language: "en" })).rejects.toMatchObject({ code: "PERMISSION_DENIED" });
  });

  it("ListRelatedArticles: most shared tags first, then the same section, never itself, same language, at most 3", async () => {
    const main = await published("main", S1, [T(1), T(2)]);
    await published("two-tags", S2, [T(1), T(2)]);
    await published("one-tag", S2, [T(2)]);
    await published("section-old", S1, []);
    await published("section-new", S1, []);
    await published("other", S2, []);
    const related = new ListRelatedArticles(articles, new ListPublishedArticles(articles, new FakeMediaSummaries()));
    expect((await related.execute({ articleId: main.id, language: "ar" })).map((card) => card.articleId)).toEqual(["two-tags", "one-tag", "section-new"]);
    expect(await related.execute({ articleId: main.id, language: "en" })).toEqual([]);
    expect(await related.execute({ articleId: "missing", language: "ar" })).toEqual([]);
  });
});
