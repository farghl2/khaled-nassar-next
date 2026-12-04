import { describe, expect, it } from "vitest";
import type { TransactionRunner } from "@/server/platform/database/transaction-runner.port";
import type { ActorResolver } from "@/server/platform/permissions/actor-resolver.port";
import { MovableClock, RecordingAuditLog, SequentialIds } from "@/server/platform/testing/fakes";
import { Article } from "../../domain/article";
import { applyPatch, EMPTY_COPY } from "../../domain/working-copy";
import { AfterPublicChange } from "../../application/after-public-change";
import { ArchiveArticle } from "../../application/archive-article.use-case";
import { ArticleEditorAssembler } from "../../application/article-editor-view";
import { DuplicateArticle } from "../../application/duplicate-article.use-case";
import { GetRevision } from "../../application/get-revision.use-case";
import { ListRevisions } from "../../application/list-revisions.use-case";
import { MarkTranslationUpToDate } from "../../application/mark-translation-up-to-date.use-case";
import { PublishChanges } from "../../application/publish-changes.use-case";
import { PublishGate } from "../../application/publish-gate";
import { RestoreRevision } from "../../application/restore-revision.use-case";
import { RewordCorrection } from "../../application/reword-correction.use-case";
import { UnpublishTranslation } from "../../application/unpublish-translation.use-case";
import { actorFor, FakeMedia, FakeTaxonomy, RecordingRefresh } from "../../application/__tests__/fakes/fake-ports";
import {
  InMemoryArticleRepository,
  InMemoryChecklistQuestionRepository,
  InMemoryCorrectionRepository,
  InMemoryRevisionRepository,
} from "../../application/__tests__/fakes/in-memory-articles";
import { revisionOf } from "../../application/revision-snapshot";
import { AddTranslation } from "../../application/add-translation.use-case";
import {
  createAddTranslationHandler,
  createArchiveHandler,
  createDuplicateHandler,
  createGetRevisionHandler,
  createListRevisionsHandler,
  createMarkUpToDateHandler,
  createPublishChangesHandler,
  createRestoreRevisionHandler,
  createRewordCorrectionHandler,
  createUnpublishHandler,
} from "../article-versions.routes";

const SITE = "http://localhost:3000";
const ID = "00000000-0000-7000-8000-0000000000d1";
const CORRECTION = "00000000-0000-7000-8000-0000000000e1";

async function build() {
  const revisions = new InMemoryRevisionRepository();
  const articles = new InMemoryArticleRepository(revisions);
  const corrections = new InMemoryCorrectionRepository();
  const clock = new MovableClock(new Date("2026-12-03T08:00:00Z"));
  const ids = new SequentialIds();
  const audit = new RecordingAuditLog();
  const tx: TransactionRunner = { run: (work) => work() };
  const media = new FakeMedia();
  const editor = new ArticleEditorAssembler(new FakeTaxonomy(), media);
  const after = new AfterPublicChange(articles, new RecordingRefresh(), clock);
  const gate = new PublishGate(editor, new InMemoryChecklistQuestionRepository());

  const article = Article.create({ id: ID, translationId: "t-ar", language: "ar", type: "news", sectionId: "s-1", createdBy: "u-owner", copy: applyPatch(EMPTY_COPY, { title: "عنوان", whatHappened: ["أ", "ب"] }), now: clock.now() });
  article.updateSettings({ featuredImageId: "m-ready" }, clock.now());
  article.setSlug("media-law", clock.now());
  const revision = await revisions.add(revisionOf({ id: "00000000-0000-7000-8000-0000000000f1", article, translation: article.translation("ar"), kind: "first_publish", createdBy: "u-owner", now: clock.now() }));
  article.translation("ar").publish({ revisionId: revision.id, publisherId: "u-owner", now: clock.now() });
  article.translation("ar").saveCopy({ patch: { title: "معدّل" }, baseVersion: 0, lockToken: "tab-token-1", user: { id: "u-owner", name: "o" }, now: clock.now() });
  await articles.save(article);
  corrections.rows.push({ id: CORRECTION, translationId: "t-ar", revisionId: revision.id, description: "The date was wrong", correctedAt: clock.now(), createdBy: "u-owner" });

  const actors: ActorResolver = { resolve: async (request) => actorFor((request.headers.get("x-test-actor") ?? "owner") as "owner" | "writer" | "editor") };
  const a = () => actors;
  return {
    revisionId: revision.id,
    publishChanges: createPublishChangesHandler(() => new PublishChanges(articles, revisions, corrections, gate, editor, after, audit, tx, ids, clock), a),
    unpublish: createUnpublishHandler(() => new UnpublishTranslation(articles, editor, after, audit, tx, clock), a),
    upToDate: createMarkUpToDateHandler(() => new MarkTranslationUpToDate(articles, editor, clock), a),
    list: createListRevisionsHandler(() => new ListRevisions(articles, revisions), a),
    get: createGetRevisionHandler(() => new GetRevision(articles, revisions), a),
    restore: createRestoreRevisionHandler(() => new RestoreRevision(articles, revisions, editor, audit, tx, ids, clock), a),
    reword: createRewordCorrectionHandler(() => new RewordCorrection(articles, corrections, after, audit, tx), a),
    duplicate: createDuplicateHandler(() => new DuplicateArticle(articles, editor, media, audit, tx, ids, clock), a),
    archive: createArchiveHandler(() => new ArchiveArticle(articles, editor, after, audit, tx, clock), a, false),
    addTranslation: createAddTranslationHandler(() => new AddTranslation(articles, editor, audit, tx, ids, clock), a),
    unarchive: createArchiveHandler(() => new ArchiveArticle(articles, editor, after, audit, tx, clock), a, true),
  };
}

const req = (method: string, body?: unknown, actor = "owner") =>
  new Request(`${SITE}/api/articles/${ID}`, {
    method,
    headers: { "content-type": "application/json", "x-test-actor": actor, ...(method === "GET" ? {} : { Origin: SITE }) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
const ctx = (params: Record<string, string>) => ({ params: Promise.resolve({ id: ID, language: "ar", ...params }) });

describe("live article routes (spec 03 §5, slice 4)", () => {
  it("publish-changes: invalid kind 422, writer 403, minor fix 200", async () => {
    const routes = await build();
    expect((await routes.publishChanges(req("POST", { kind: "huge" }), ctx({}))).status).toBe(422);
    expect((await routes.publishChanges(req("POST", { kind: "minor" }, "writer"), ctx({}))).status).toBe(403);
    const ok = await routes.publishChanges(req("POST", { kind: "minor" }), ctx({}));
    expect(ok.status).toBe(200);
    expect((await ok.json()).data.translations[0].hasUnpublishedChanges).toBe(false);
  });

  it("versions: list, get (404 for another translation's id), restore", async () => {
    const routes = await build();
    const list = await (await routes.list(req("GET"), ctx({}))).json();
    expect(list.data.map((r: { version: number }) => r.version)).toEqual([1]);
    expect((await routes.get(req("GET"), ctx({ revisionId: routes.revisionId }))).status).toBe(200);
    expect((await routes.get(req("GET"), ctx({ revisionId: "00000000-0000-7000-8000-0000000000aa" }))).status).toBe(404);
    expect((await routes.get(req("GET"), ctx({ revisionId: "x" }))).status).toBe(422);
    expect((await routes.list(req("GET", undefined, "writer"), ctx({}))).status).toBe(404);
    const restored = await routes.restore(req("POST"), ctx({ revisionId: routes.revisionId }));
    expect((await restored.json()).data.translations[0].copy.title).toBe("عنوان");
  });

  it("corrections: reword 200, too short 422, writer 403", async () => {
    const routes = await build();
    expect((await routes.reword(req("PATCH", { description: "The year in the headline was wrong" }), ctx({ correctionId: CORRECTION }))).status).toBe(200);
    expect((await routes.reword(req("PATCH", { description: "short" }), ctx({ correctionId: CORRECTION }))).status).toBe(422);
    expect((await routes.reword(req("PATCH", { description: "Long enough wording" }, "writer"), ctx({ correctionId: CORRECTION }))).status).toBe(403);
  });

  it("unpublish, mark up to date, duplicate (201), archive and restore (delete only)", async () => {
    const routes = await build();
    expect((await routes.upToDate(req("POST"), ctx({}))).status).toBe(200);
    expect((await (await routes.duplicate(req("POST"), ctx({}))).json()).data.slug).toBeNull();
    expect((await routes.archive(req("POST", undefined, "editor"), ctx({}))).status).toBe(403);
    expect((await routes.unpublish(req("POST", { alsoOtherLanguage: "yes" }), ctx({}))).status).toBe(422);
    expect((await (await routes.unpublish(req("POST", {}), ctx({}))).json()).data.translations[0].status).toBe("unpublished");
    expect((await (await routes.archive(req("POST"), ctx({}))).json()).data.archivedAt).not.toBeNull();
    expect((await (await routes.unarchive(req("POST"), ctx({}))).json()).data.archivedAt).toBeNull();
  });

  it("adds a translation (201), refuses a bad language (422), a second one (409) and a writer (403)", async () => {
    const routes = await build();
    expect((await routes.addTranslation(req("POST", { language: "fr" }), ctx({}))).status).toBe(422);
    expect((await routes.addTranslation(req("POST", { language: "en" }, "writer"), ctx({}))).status).toBe(403);
    expect((await routes.addTranslation(req("POST", { language: "en" }), ctx({}))).status).toBe(201);
    expect((await routes.addTranslation(req("POST", { language: "en" }), ctx({}))).status).toBe(409);
  });
});
