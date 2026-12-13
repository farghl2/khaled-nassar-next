import { beforeEach, describe, expect, it } from "vitest";
import { Article } from "../../domain/article";
import { applyPatch, EMPTY_COPY, type Language } from "../../domain/working-copy";
import { ArticlesForBrief } from "../articles-for-brief";
import { BreakingChecklist } from "../breaking-checklist";
import { InMemoryArticleRepository, InMemoryChecklistQuestionRepository, InMemoryRevisionRepository } from "./fakes/in-memory-articles";

const now = new Date("2026-12-02T09:00:00Z");

describe("ArticlesForBrief (spec 06 §2, articles item 3)", () => {
  let revisions: InMemoryRevisionRepository;
  let repo: InMemoryArticleRepository;
  let articles: ArticlesForBrief;

  /** An article published in `languages`; the published text has the given title, points and "Why it matters". */
  async function published(id: string, languages: Language[], options: { title?: string; whyItMatters?: string; at?: Date } = {}) {
    const [first, ...others] = languages;
    const article = Article.create({ id, translationId: `${id}-${first}`, language: first!, type: "news", sectionId: "s-1", createdBy: "u-1", now });
    article.setSlug(`slug-${id}`, now);
    for (const language of others) article.addTranslation({ id: `${id}-${language}`, language, createdBy: "u-1", now });
    for (const language of languages) {
      const copy = applyPatch(EMPTY_COPY, {
        title: options.title ?? `Title ${id} ${language}`,
        whatHappened: [`First point ${id}`, "Second point"],
        body: options.whyItMatters ? [{ type: "why_it_matters", content: [{ text: options.whyItMatters }] }] : [],
      });
      const revision = await revisions.add({
        id: `${id}-r-${language}`,
        translationId: `${id}-${language}`,
        kind: "first_publish",
        snapshot: { ...copy, slug: `slug-${id}`, type: "news", sectionId: "s-1", tagIds: [], featuredImageId: null, cardLine: null },
        note: null,
        restoredFromId: null,
        riskyConfirmed: false,
        checklist: [],
        createdBy: "u-1",
        createdAt: now,
      });
      // The working copy matches the published text, as after a real publish.
      article.translation(language).props.copy = copy;
      article.translation(language).publish({ revisionId: revision.id, publisherId: "u-1", now: options.at ?? now });
    }
    await repo.save(article);
    return article;
  }

  beforeEach(() => {
    revisions = new InMemoryRevisionRepository();
    repo = new InMemoryArticleRepository(revisions);
    articles = new ArticlesForBrief(repo, revisions);
  });

  it("gives cards of articles published in the language, in the order asked, leaving the rest out", async () => {
    await published("a1", ["ar"]);
    await published("a2", ["ar", "en"]);
    const archived = await published("a3", ["ar"]);
    archived.archive(now);
    await repo.save(archived);
    const draft = Article.create({ id: "a4", translationId: "a4-ar", language: "ar", createdBy: "u-1", now });
    await repo.save(draft);

    const cards = await articles.cardsByIds({ ids: ["a2", "a1", "a3", "a4", "missing"], language: "ar" });
    expect(cards).toEqual([
      { articleId: "a2", slug: "slug-a2", title: "Title a2 ar", type: "news", publishedAt: now },
      { articleId: "a1", slug: "slug-a1", title: "Title a1 ar", type: "news", publishedAt: now },
    ]);
    expect((await articles.cardsByIds({ ids: ["a1", "a2"], language: "en" })).map((card) => card.articleId)).toEqual(["a2"]);
    expect(await articles.cardsByIds({ ids: [], language: "ar" })).toEqual([]);
  });

  it("searches published headlines in the language, newest first, at most the limit, with the prefill", async () => {
    await published("a1", ["ar"], { title: "Budget passed", whyItMatters: "Salaries stay the same", at: new Date("2026-12-01T09:00:00Z") });
    await published("a2", ["ar"], { title: "Budget debate", at: new Date("2026-12-02T08:00:00Z") });
    await published("a3", ["en"], { title: "Budget in English" });

    const found = await articles.search({ language: "ar", q: "budget", limit: 20 });
    expect(found.map((option) => option.articleId)).toEqual(["a2", "a1"]);
    expect(found[1]?.prefill).toEqual({ whatHappened: ["First point a1", "Second point"], whyItMatters: "Salaries stay the same" });
    expect(found[0]?.prefill.whyItMatters).toBeNull();
    expect(await articles.search({ language: "ar", q: "budget", limit: 1 })).toHaveLength(1);
    expect((await articles.search({ language: "ar", q: "", limit: 20 })).length).toBe(2);
  });

  it("searches only the types asked for, as the breaking banner's search does (spec 06 §8.2)", async () => {
    const breaking = await published("b1", ["ar"], { title: "Ring road closed" });
    breaking.updateSettings({ type: "breaking" }, now);
    await repo.save(breaking);
    await published("n1", ["ar"], { title: "Ring road reopens" });

    expect((await articles.search({ language: "ar", q: "ring", limit: 20, types: ["breaking"] })).map((option) => option.articleId)).toEqual(["b1"]);
    expect((await articles.search({ language: "ar", q: "ring", limit: 20 })).length).toBe(2);
  });

  it("prefills from the published text, or answers null when not published in the language", async () => {
    await published("a1", ["ar"], { whyItMatters: "It matters" });
    expect(await articles.briefPrefill({ articleId: "a1", language: "ar" })).toEqual({ whatHappened: ["First point a1", "Second point"], whyItMatters: "It matters" });
    expect(await articles.briefPrefill({ articleId: "a1", language: "en" })).toBeNull();
    expect(await articles.briefPrefill({ articleId: "missing", language: "ar" })).toBeNull();
  });
});

describe("BreakingChecklist (spec 06 §2.10, spec 03 §3.7)", () => {
  it("asks only the active breaking questions and applies spec 03's answer rule", async () => {
    const checklist = new BreakingChecklist(new InMemoryChecklistQuestionRepository());
    expect((await checklist.questions()).map((question) => question.id)).toEqual(["q-amir", "q-sources", "q-named"]);
    const safe = [
      { questionId: "q-amir", answer: false },
      { questionId: "q-sources", answer: true },
      { questionId: "q-named", answer: false },
    ];
    expect(await checklist.check({ answers: safe, confirmRisky: false })).toMatchObject({ risky: false, answers: [{ questionId: "q-amir", questionTextEn: "Amir statement?" }, {}, {}] });
    await expect(checklist.check({ answers: safe.slice(1), confirmRisky: false })).rejects.toMatchObject({ code: "ARTICLE_CHECKLIST_INCOMPLETE" });
    const risky = safe.map((answer) => (answer.questionId === "q-amir" ? { ...answer, answer: true } : answer));
    await expect(checklist.check({ answers: risky, confirmRisky: false })).rejects.toMatchObject({ code: "ARTICLE_CHECKLIST_RISKY_NOT_CONFIRMED" });
    expect((await checklist.check({ answers: risky, confirmRisky: true })).risky).toBe(true);
  });
});
