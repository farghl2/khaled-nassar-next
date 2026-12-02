import { describe, expect, it } from "vitest";
import type { TransactionRunner } from "@/server/platform/database/transaction-runner.port";
import type { ActorResolver } from "@/server/platform/permissions/actor-resolver.port";
import { MovableClock, RecordingAuditLog, SequentialIds } from "@/server/platform/testing/fakes";
import { Article } from "../../domain/article";
import { applyPatch, EMPTY_COPY } from "../../domain/working-copy";
import { ArticleEditorAssembler } from "../../application/article-editor-view";
import { ListChecklistQuestions } from "../../application/list-checklist-questions.use-case";
import { PublishTranslation } from "../../application/publish-translation.use-case";
import { PublishGate } from "../../application/publish-gate";
import { AfterPublicChange } from "../../application/after-public-change";
import { actorFor, FakeMedia, FakeTaxonomy, RecordingBreaking, RecordingRefresh } from "../../application/__tests__/fakes/fake-ports";
import { InMemoryArticleRepository, InMemoryChecklistQuestionRepository, InMemoryRevisionRepository } from "../../application/__tests__/fakes/in-memory-articles";
import { createListChecklistQuestionsHandler, createPublishHandler } from "../article-publishing.routes";

const SITE = "http://localhost:3000";
const ID = "00000000-0000-7000-8000-0000000000c1";
const Q = (n: number) => `00000000-0000-7000-8000-00000000009${n}`;

async function build() {
  const revisions = new InMemoryRevisionRepository();
  const articles = new InMemoryArticleRepository(revisions);
  const questions = new InMemoryChecklistQuestionRepository();
  questions.rows = [1, 2].map((n) => ({ id: Q(n), textAr: "س", textEn: "Q", riskyAnswer: "yes" as const, inBreakingChecklist: true, isActive: true, position: n }));
  const clock = new MovableClock(new Date("2026-12-03T08:00:00Z"));
  const article = Article.create({ id: ID, translationId: "t", language: "ar", type: "news", sectionId: "s-1", createdBy: "u-owner", copy: applyPatch(EMPTY_COPY, { title: "عنوان", whatHappened: ["أ", "ب"] }), now: clock.now() });
  article.updateSettings({ featuredImageId: "m-ready" }, clock.now());
  article.setSlug("media-law", clock.now());
  await articles.save(article);
  const tx: TransactionRunner = { run: (work) => work() };
  const actors: ActorResolver = { resolve: async (request) => actorFor((request.headers.get("x-test-actor") ?? "owner") as "owner" | "writer") };
  const editor = new ArticleEditorAssembler(new FakeTaxonomy(), new FakeMedia());
  const useCase = new PublishTranslation(articles, revisions, new PublishGate(editor, questions), editor, new AfterPublicChange(articles, new RecordingRefresh(), clock), new RecordingBreaking(), new RecordingAuditLog(), tx, new SequentialIds(), clock);
  return {
    publish: createPublishHandler(() => useCase, () => actors),
    questions: createListChecklistQuestionsHandler(() => new ListChecklistQuestions(questions), () => actors),
  };
}

const post = (body: unknown, actor = "owner") =>
  new Request(`${SITE}/api/articles/${ID}/translations/ar/publish`, { method: "POST", headers: { Origin: SITE, "x-test-actor": actor, "content-type": "application/json" }, body: JSON.stringify(body) });
const params = (language = "ar") => ({ params: Promise.resolve({ id: ID, language }) });

describe("publishing routes (spec 03 §5)", () => {
  it("publishes (200), refuses an incomplete checklist (422), an unconfirmed risky answer (422), a writer (403) and a second publish (409)", async () => {
    const routes = await build();
    expect((await (await routes.publish(post({ checklist: [{ questionId: Q(1), answer: false }] }), params())).json()).error.code).toBe("ARTICLE_CHECKLIST_INCOMPLETE");
    const risky = { checklist: [{ questionId: Q(1), answer: true }, { questionId: Q(2), answer: false }] };
    expect((await routes.publish(post(risky), params())).status).toBe(422);
    expect((await routes.publish(post(risky, "writer"), params())).status).toBe(403);
    const ok = await routes.publish(post({ ...risky, confirmRisky: true }), params());
    expect(ok.status).toBe(200);
    expect((await ok.json()).data.translations[0].status).toBe("published");
    expect((await routes.publish(post({ ...risky, confirmRisky: true }), params())).status).toBe(409);
    expect((await routes.publish(post({ checklist: "nope" }), params())).status).toBe(422);
    expect((await routes.publish(post({ checklist: [] }), params("fr"))).status).toBe(422);
  });

  it("lists the checklist questions", async () => {
    const routes = await build();
    const response = await routes.questions(new Request(`${SITE}/api/articles/checklist-questions`, { headers: { "x-test-actor": "writer" } }));
    expect((await response.json()).data.map((q: { id: string }) => q.id)).toEqual([Q(1), Q(2)]);
  });
});
