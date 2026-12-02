import { describe, expect, it } from "vitest";
import type { TransactionRunner } from "@/server/platform/database/transaction-runner.port";
import type { ActorResolver } from "@/server/platform/permissions/actor-resolver.port";
import { MovableClock, RecordingAuditLog, SequentialIds } from "@/server/platform/testing/fakes";
import { Article } from "../../domain/article";
import { applyPatch, EMPTY_COPY } from "../../domain/working-copy";
import { ArticleEditorAssembler } from "../../application/article-editor-view";
import { CancelSchedule } from "../../application/cancel-schedule.use-case";
import { CreatePreviewLink } from "../../application/create-preview-link.use-case";
import { ListPreviewLinks } from "../../application/list-preview-links.use-case";
import { PublishGate } from "../../application/publish-gate";
import { RejectTranslation } from "../../application/reject-translation.use-case";
import { ReplaceChecklistQuestions } from "../../application/replace-checklist-questions.use-case";
import { RevokePreviewLink } from "../../application/revoke-preview-link.use-case";
import { ScheduleTranslation } from "../../application/schedule-translation.use-case";
import { SubmitForReview } from "../../application/submit-for-review.use-case";
import { WithdrawFromReview } from "../../application/withdraw-from-review.use-case";
import { actorFor, FakeMedia, FakeTaxonomy } from "../../application/__tests__/fakes/fake-ports";
import { InMemoryArticleRepository, InMemoryChecklistQuestionRepository, InMemoryPreviewLinkRepository, InMemoryRevisionRepository } from "../../application/__tests__/fakes/in-memory-articles";
import {
  createCancelScheduleHandler,
  createPreviewLinkHandlers,
  createRejectHandler,
  createReplaceChecklistHandler,
  createRevokePreviewLinkHandler,
  createScheduleHandler,
  createSubmitHandler,
  createWithdrawHandler,
} from "../article-review.routes";

const SITE = "http://localhost:3000";
const ID = "00000000-0000-7000-8000-0000000000d7";
const Q = "00000000-0000-7000-8000-0000000000e7";

async function build() {
  const revisions = new InMemoryRevisionRepository();
  const articles = new InMemoryArticleRepository(revisions);
  const clock = new MovableClock(new Date("2026-12-03T08:00:00Z"));
  const ids = new SequentialIds();
  const audit = new RecordingAuditLog();
  const tx: TransactionRunner = { run: (work) => work() };
  const editor = new ArticleEditorAssembler(new FakeTaxonomy(), new FakeMedia());
  const questions = new InMemoryChecklistQuestionRepository();
  questions.rows = [{ id: Q, textAr: "س", textEn: "Q", riskyAnswer: null, inBreakingChecklist: true, isActive: true, position: 1 }];
  const article = Article.create({ id: ID, translationId: "t-ar", language: "ar", type: "news", sectionId: "s-1", createdBy: "u-writer", copy: applyPatch(EMPTY_COPY, { title: "عنوان", whatHappened: ["أ", "ب"] }), now: clock.now() });
  article.updateSettings({ featuredImageId: "m-ready" }, clock.now());
  article.setSlug("media-law", clock.now());
  await articles.save(article);
  const deps = { articles, editor, audit, clock };
  const links = new InMemoryPreviewLinkRepository();
  const tokens = { random: () => "token-abcdefghijklmnopqrstuvwxyz", hash: (t: string) => `h:${t}` };
  const actors: ActorResolver = { resolve: async (request) => actorFor((request.headers.get("x-test-actor") ?? "owner") as "owner" | "writer" | "editor", request.headers.get("x-test-actor") === "writer" ? "u-writer" : undefined) };
  const a = () => actors;
  return {
    links,
    submit: createSubmitHandler(() => new SubmitForReview(articles, revisions, editor, audit, tx, ids, clock), a),
    withdraw: createWithdrawHandler(() => new WithdrawFromReview(deps), a),
    reject: createRejectHandler(() => new RejectTranslation(deps), a),
    schedule: createScheduleHandler(() => new ScheduleTranslation(articles, revisions, new PublishGate(editor, questions), editor, audit, tx, ids, clock), a),
    cancel: createCancelScheduleHandler(() => new CancelSchedule(deps), a),
    preview: createPreviewLinkHandlers(() => new CreatePreviewLink(articles, links, tokens, audit, ids, clock, SITE), () => new ListPreviewLinks(articles, links, clock), a),
    revoke: createRevokePreviewLinkHandler(() => new RevokePreviewLink(articles, links), a),
    checklist: createReplaceChecklistHandler(() => new ReplaceChecklistQuestions(questions, audit, tx), a),
  };
}

const req = (method: string, body?: unknown, actor = "owner") =>
  new Request(`${SITE}/api/articles/${ID}`, { method, headers: { "content-type": "application/json", "x-test-actor": actor, ...(method === "GET" ? {} : { Origin: SITE }) }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
const ctx = (extra: Record<string, string> = {}) => ({ params: Promise.resolve({ id: ID, language: "ar", ...extra }) });
const status = async (response: Promise<Response>) => (await response).status;

describe("review, schedule and preview routes (spec 03 §5, slice 6)", () => {
  it("submit → reject (reason required, publish only) → submit → withdraw", async () => {
    const r = await build();
    expect(await status(r.submit(req("POST", {}, "writer"), ctx()))).toBe(200);
    expect(await status(r.reject(req("POST", { reason: "x" }, "writer"), ctx()))).toBe(403);
    expect(await status(r.reject(req("POST", { reason: "" }), ctx()))).toBe(422);
    expect(await status(r.reject(req("POST", { reason: 5 }), ctx()))).toBe(422);
    expect(await status(r.reject(req("POST", { reason: "Needs a source" }), ctx()))).toBe(200);
    expect(await status(r.submit(req("POST", {}, "writer"), ctx()))).toBe(200);
    expect(await status(r.withdraw(req("POST", {}, "writer"), ctx()))).toBe(200);
    expect(await status(r.withdraw(req("POST", {}, "writer"), ctx()))).toBe(409);
  });

  it("schedule: invalid date 422, writer 403, success, then cancel", async () => {
    const r = await build();
    const body = { publishAt: "2026-12-03T12:00:00+03:00", checklist: [{ questionId: Q, answer: false }] };
    expect(await status(r.schedule(req("POST", { ...body, publishAt: "tomorrow" }), ctx()))).toBe(422);
    expect(await status(r.schedule(req("POST", body, "writer"), ctx()))).toBe(403);
    const ok = await r.schedule(req("POST", body), ctx());
    expect((await ok.json()).data.translations[0]).toMatchObject({ status: "scheduled", scheduledAt: "2026-12-03T09:00:00.000Z" });
    expect(await status(r.cancel(req("POST", {}), ctx()))).toBe(200);
  });

  it("preview links: create 201, list, revoke 204 then 404", async () => {
    const r = await build();
    const created = await (await r.preview.POST(req("POST", {}), ctx())).json();
    expect(created.data.url).toBe(`${SITE}/ar/preview/token-abcdefghijklmnopqrstuvwxyz`);
    expect((await (await r.preview.GET(req("GET"), ctx())).json()).data).toHaveLength(1);
    expect(await status(r.revoke(req("DELETE"), ctx({ linkId: created.data.id })))).toBe(204);
    expect(await status(r.revoke(req("DELETE"), ctx({ linkId: created.data.id })))).toBe(404);
  });

  it("checklist questions: owner only, validated", async () => {
    const r = await build();
    const questions = [{ id: Q, textAr: "سؤال", textEn: "Question", riskyAnswer: "yes", inBreakingChecklist: true, isActive: true, position: 1 }];
    const put = (body: unknown, actor = "owner") => r.checklist(new Request(`${SITE}/api/articles/checklist-questions`, { method: "PUT", headers: { Origin: SITE, "x-test-actor": actor, "content-type": "application/json" }, body: JSON.stringify(body) }));
    expect(await status(put({ questions }, "editor"))).toBe(403);
    expect(await status(put({ questions: [] }))).toBe(422);
    expect(await status(put({ questions }))).toBe(200);
  });
});
