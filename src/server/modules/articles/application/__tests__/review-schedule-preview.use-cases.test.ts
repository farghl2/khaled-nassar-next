import { beforeEach, describe, expect, it } from "vitest";
import type { TransactionRunner } from "@/server/platform/database/transaction-runner.port";
import { MovableClock, RecordingAuditLog, SequentialIds } from "@/server/platform/testing/fakes";
import { Article } from "../../domain/article";
import { applyPatch, EMPTY_COPY } from "../../domain/working-copy";
import { AfterPublicChange } from "../after-public-change";
import { ArticleEditorAssembler } from "../article-editor-view";
import { CancelSchedule } from "../cancel-schedule.use-case";
import { CreatePreviewLink } from "../create-preview-link.use-case";
import { GetPreview } from "../get-preview.use-case";
import { ListPreviewLinks } from "../list-preview-links.use-case";
import { PublishDueArticles } from "../publish-due-articles.use-case";
import { PublishGate } from "../publish-gate";
import { ReadableArticle } from "../readable-article";
import { RejectTranslation } from "../reject-translation.use-case";
import { ReplaceChecklistQuestions } from "../replace-checklist-questions.use-case";
import { RevokePreviewLink } from "../revoke-preview-link.use-case";
import { ScheduleTranslation } from "../schedule-translation.use-case";
import { SubmitForReview } from "../submit-for-review.use-case";
import { WithdrawFromReview } from "../withdraw-from-review.use-case";
import { actorFor, FakeMedia, FakeMediaSummaries, FakeStaffNames, FakeTaxonomy, RecordingBreaking, RecordingRefresh } from "./fakes/fake-ports";
import {
  InMemoryArticleRepository,
  InMemoryChecklistQuestionRepository,
  InMemoryCorrectionRepository,
  InMemoryPreviewLinkRepository,
  InMemoryRevisionRepository,
  SAFE_ANSWERS,
  SEEDED_QUESTIONS,
} from "./fakes/in-memory-articles";

const tx: TransactionRunner = { run: (work) => work() };
const owner = actorFor("owner", "u-owner");
const writer = actorFor("writer", "u-writer");
const tokens = { random: () => "token-abcdefghijklmnopqrstuvwxyz", hash: (token: string) => `hash:${token}` };

describe("review, scheduling and preview (spec 03 §4, slice 6)", () => {
  let revisions: InMemoryRevisionRepository;
  let articles: InMemoryArticleRepository;
  let clock: MovableClock;
  let audit: RecordingAuditLog;
  let ids: SequentialIds;
  let editor: ArticleEditorAssembler;
  let refresh: RecordingRefresh;
  let questions: InMemoryChecklistQuestionRepository;

  beforeEach(() => {
    revisions = new InMemoryRevisionRepository();
    articles = new InMemoryArticleRepository(revisions);
    clock = new MovableClock(new Date("2026-12-03T08:00:00Z"));
    audit = new RecordingAuditLog();
    ids = new SequentialIds();
    editor = new ArticleEditorAssembler(new FakeTaxonomy(), new FakeMedia());
    refresh = new RecordingRefresh();
    questions = new InMemoryChecklistQuestionRepository();
  });

  const deps = () => ({ articles, editor, audit, clock });
  async function ready(id: string, createdBy = "u-writer", type: "news" | "breaking" = "news") {
    const article = Article.create({ id, translationId: `${id}-ar`, language: "ar", type, sectionId: "s-1", createdBy, copy: applyPatch(EMPTY_COPY, { title: "عنوان", whatHappened: ["أ", "ب"] }), now: clock.now() });
    article.updateSettings({ featuredImageId: "m-ready" }, clock.now());
    article.setSlug(`slug-${id}`, clock.now());
    await articles.save(article);
    return article;
  }
  const schedule = () => new ScheduleTranslation(articles, revisions, new PublishGate(editor, questions), editor, audit, tx, ids, clock);

  it("submit (requirements met) → reject with a reason → resubmit → withdraw by the writer", async () => {
    await ready("r1");
    const submit = new SubmitForReview(articles, revisions, editor, audit, tx, ids, clock);
    expect((await submit.execute(writer, { id: "r1", language: "ar" })).translations[0]?.status).toBe("ready_for_review");
    expect(revisions.rows.at(-1)).toMatchObject({ kind: "draft", note: "submitted for review" });
    await expect(new RejectTranslation(deps()).execute(writer, { id: "r1", language: "ar", reason: "x" })).rejects.toMatchObject({ code: "PERMISSION_DENIED" });
    const rejected = await new RejectTranslation(deps()).execute(owner, { id: "r1", language: "ar", reason: " Needs a second source " });
    expect(rejected.translations[0]).toMatchObject({ status: "rejected", rejectionReason: "Needs a second source" });
    await submit.execute(writer, { id: "r1", language: "ar" });
    await expect(new WithdrawFromReview(deps()).execute(actorFor("writer", "u-other"), { id: "r1", language: "ar" })).rejects.toMatchObject({ code: "ARTICLE_NOT_FOUND" });
    expect((await new WithdrawFromReview(deps()).execute(writer, { id: "r1", language: "ar" })).translations[0]?.status).toBe("draft");
    expect(audit.actions()).toEqual(["article_submitted_for_review", "article_rejected", "article_submitted_for_review", "article_withdrawn_from_review"]);

    const incomplete = await ready("r2");
    incomplete.props.slug = null;
    await articles.save(incomplete);
    await expect(submit.execute(writer, { id: "r2", language: "ar" })).rejects.toMatchObject({ code: "ARTICLE_REQUIREMENTS_MISSING" });
  });

  it("schedules with the checklist and a frozen version; cancel goes back to draft", async () => {
    await ready("s1", "u-owner");
    await expect(schedule().execute(owner, { id: "s1", language: "ar", publishAt: new Date(clock.now().getTime() + 60_000), checklist: SAFE_ANSWERS })).rejects.toMatchObject({
      code: "ARTICLE_SCHEDULE_TIME_INVALID",
    });
    const at = new Date(clock.now().getTime() + 10 * 60_000);
    const view = await schedule().execute(owner, { id: "s1", language: "ar", publishAt: at, checklist: SAFE_ANSWERS });
    expect(view.translations[0]).toMatchObject({ status: "scheduled", scheduledAt: at.toISOString() });
    expect(revisions.rows.at(-1)).toMatchObject({ note: "scheduled", checklist: expect.arrayContaining([expect.objectContaining({ questionId: "q-amir" })]) });
    await expect(new CancelSchedule(deps()).execute(writer, { id: "s1", language: "ar" })).rejects.toMatchObject({ code: "PERMISSION_DENIED" });
    expect((await new CancelSchedule(deps()).execute(owner, { id: "s1", language: "ar" })).translations[0]?.status).toBe("draft");
  });

  it("PublishDueArticles publishes the frozen version once due, not later edits, and only once", async () => {
    await ready("s2", "u-owner", "breaking");
    const at = new Date(clock.now().getTime() + 5 * 60_000);
    await schedule().execute(owner, { id: "s2", language: "ar", publishAt: at, checklist: SAFE_ANSWERS.filter((a) => ["q-amir", "q-sources", "q-named"].includes(a.questionId)) });
    const stored = (await articles.findById("s2"))!;
    stored.translation("ar").saveCopy({ patch: { title: "edited after scheduling" }, baseVersion: 0, lockToken: "tab-token-1", user: { id: "u", name: "u" }, now: clock.now() });
    await articles.save(stored);

    const breaking = new RecordingBreaking();
    const job = new PublishDueArticles(articles, new AfterPublicChange(articles, refresh, clock), breaking, audit, tx, clock);
    expect(await job.execute()).toEqual({ published: 0 });
    clock.advance(6 * 60_000);
    expect(await job.execute()).toEqual({ published: 1 });
    expect(await job.execute()).toEqual({ published: 0 });
    const published = (await articles.findById("s2"))!.translation("ar");
    expect(published.props.status).toBe("published");
    expect(revisions.rows.find((r) => r.id === published.props.publishedRevisionId)?.snapshot.title).toBe("عنوان");
    expect(audit.entries.at(-1)).toMatchObject({ actorId: null, action: "article_published_on_schedule" });
    expect(breaking.calls).toEqual([{ articleId: "s2", language: "ar", actorId: null }]);
    expect(refresh.calls.at(-1)).toContain("article:s2");
  });

  it("preview links: created for 24 hours, listed, opened without signing in until they expire, revoked", async () => {
    await ready("p1");
    const links = new InMemoryPreviewLinkRepository();
    const create = new CreatePreviewLink(articles, links, tokens, audit, ids, clock, "https://example.com");
    const created = await create.execute(writer, { id: "p1", language: "ar" });
    expect(created.url).toBe("https://example.com/ar/preview/token-abcdefghijklmnopqrstuvwxyz");
    expect(links.rows[0]?.tokenHash).toBe("hash:token-abcdefghijklmnopqrstuvwxyz");
    expect(await new ListPreviewLinks(articles, links, clock).execute(writer, { id: "p1", language: "ar" })).toHaveLength(1);

    const taxonomy = new FakeTaxonomy();
    const summaries = new FakeMediaSummaries();
    summaries.add("m-ready");
    const get = new GetPreview(articles, links, tokens, new ReadableArticle(new InMemoryCorrectionRepository(), taxonomy, summaries, new FakeStaffNames()), clock);
    const view = await get.execute({ token: "token-abcdefghijklmnopqrstuvwxyz" });
    expect(view).toMatchObject({ title: "عنوان", slug: "slug-p1", featuredImage: { mediaId: "m-ready" } });
    expect(await get.execute({ token: "bad token!" })).toBeNull();
    expect(await get.execute({ token: "unknown-token-abcdefghijk" })).toBeNull();
    clock.advance(24 * 60 * 60 * 1000);
    expect(await get.execute({ token: "token-abcdefghijklmnopqrstuvwxyz" })).toBeNull();

    const revoke = new RevokePreviewLink(articles, links);
    await revoke.execute(writer, { id: "p1", language: "ar", linkId: created.id });
    await expect(revoke.execute(writer, { id: "p1", language: "ar", linkId: created.id })).rejects.toMatchObject({ code: "ARTICLE_NOT_FOUND" });
    expect(await links.deleteExpiredBefore(clock.now())).toBe(0);
  });

  it("ReplaceChecklistQuestions: owner only, trims, renumbers, keeps at least one active question", async () => {
    const replace = new ReplaceChecklistQuestions(questions, audit, tx);
    await expect(replace.execute(actorFor("editor"), { questions: SEEDED_QUESTIONS })).rejects.toMatchObject({ code: "OWNER_ONLY" });
    const [first, second] = SEEDED_QUESTIONS;
    const saved = await replace.execute(owner, { questions: [{ ...second!, textEn: "  Official papers?  " }, first!] });
    expect(saved.filter((q) => q.isActive).map((q) => [q.id, q.position])).toEqual([["q-official", 1], ["q-amir", 2]]);
    expect(saved.find((q) => q.id === "q-official")?.textEn).toBe("Official papers?");
    expect(saved.find((q) => q.id === "q-sources")?.isActive).toBe(false);
    await expect(replace.execute(owner, { questions: [{ ...first!, textAr: " " }] })).rejects.toMatchObject({ code: "VALIDATION_FAILED" });
    await expect(replace.execute(owner, { questions: [{ ...first!, isActive: false }] })).rejects.toMatchObject({ fieldErrors: { questions: ["empty"] } });
    expect(audit.actions()).toEqual(["checklist_questions_changed"]);
  });
});
