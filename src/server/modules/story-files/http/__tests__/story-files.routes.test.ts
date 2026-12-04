import type { ActorResolver } from "@/server/platform/permissions/actor-resolver.port";
import { UnauthenticatedError } from "@/server/platform/errors/application-errors";
import { CreateStoryFile } from "../../application/create-story-file.use-case";
import { DeleteStoryFile } from "../../application/delete-story-file.use-case";
import { GetStoryFileForEditing } from "../../application/get-story-file.use-case";
import { AddKeyQuestion, DeleteKeyQuestion, ReorderKeyQuestions, UpdateKeyQuestion } from "../../application/key-questions.use-cases";
import { ListStoryFileOptions, ListStoryFilesForDashboard } from "../../application/list-story-files.use-case";
import { ChangeStoryFileSlug, CheckStoryFileSlug } from "../../application/story-file-slug.use-cases";
import { CloseStoryFile, MakeStoryFilePublic, ReopenStoryFile, RetryStoryFileRefresh } from "../../application/story-file-status.use-cases";
import { AddTimelineEvent, DeleteTimelineEvent, MoveTimelineEvent, UpdateTimelineEvent } from "../../application/timeline.use-cases";
import { UpdateStoryFile } from "../../application/update-story-file.use-case";
import { publishedArticle } from "../../application/__tests__/fakes/in-memory-story-files";
import { editor, owner, storyFilesKit, writer } from "../../application/__tests__/story-files-test-kit";
import {
  createAddKeyQuestionHandler,
  createAddTimelineEventHandler,
  createChangeStoryFileSlugHandler,
  createCheckStoryFileSlugHandler,
  createCreateStoryFileHandler,
  createDeleteKeyQuestionHandler,
  createDeleteStoryFileHandler,
  createDeleteTimelineEventHandler,
  createGetStoryFileHandler,
  createListStoryFilesHandler,
  createMoveTimelineEventHandler,
  createReorderKeyQuestionsHandler,
  createStoryFileOptionsHandler,
  createStoryFileStatusHandler,
  createUpdateKeyQuestionHandler,
  createUpdateStoryFileHandler,
  createUpdateTimelineEventHandler,
} from "../story-files.routes";

const SITE = "http://localhost:3000";
const ACTORS = { owner, editor, writer };
const ARTICLE = "01950000-0000-7000-8000-0000000000a1";
const IMAGE = "01950000-0000-7000-8000-0000000000b1";

function routes() {
  const k = storyFilesKit();
  k.articles.articles.set(ARTICLE, publishedArticle(ARTICLE, ["ar"]));
  const resolver: ActorResolver = {
    async resolve(request: Request) {
      const name = request.headers.get("x-test-actor");
      if (name === "nobody") throw new UnauthenticatedError();
      return ACTORS[(name ?? "editor") as keyof typeof ACTORS];
    },
  };
  const r = () => resolver;
  const statusDeps = [k.files, k.reader, k.editor, k.after, k.audit, k.tx, k.clock] as const;
  const timelineDeps = [k.files, k.events, k.reader, k.after, k.audit, k.tx, k.clock] as const;
  const questionDeps = [k.files, k.questions, k.articles, k.reader, k.after, k.audit, k.tx, k.clock] as const;
  return {
    k,
    list: createListStoryFilesHandler(() => new ListStoryFilesForDashboard(k.files, k.reader, k.media), r),
    create: createCreateStoryFileHandler(() => new CreateStoryFile(k.files, k.redirects, k.media, k.editor, k.audit, k.tx, k.clock, k.ids), r),
    options: createStoryFileOptionsHandler(() => new ListStoryFileOptions(k.files), r),
    check: createCheckStoryFileSlugHandler(() => new CheckStoryFileSlug(k.files, k.redirects), r),
    get: createGetStoryFileHandler(() => new GetStoryFileForEditing(k.files, k.editor), r),
    update: createUpdateStoryFileHandler(() => new UpdateStoryFile(k.files, k.media, k.editor, k.after, k.audit, k.tx, k.clock), r),
    remove: createDeleteStoryFileHandler(() => new DeleteStoryFile(k.files, k.articles, k.media, k.audit, k.tx), r),
    slug: createChangeStoryFileSlugHandler(() => new ChangeStoryFileSlug(k.files, k.redirects, k.reader, k.editor, k.after, k.audit, k.tx, k.clock), r),
    makePublic: createStoryFileStatusHandler(() => new MakeStoryFilePublic(...statusDeps), r),
    close: createStoryFileStatusHandler(() => new CloseStoryFile(...statusDeps), r),
    reopen: createStoryFileStatusHandler(() => new ReopenStoryFile(...statusDeps), r),
    refresh: createStoryFileStatusHandler(() => new RetryStoryFileRefresh(k.files, k.editor, k.after), r),
    addEvent: createAddTimelineEventHandler(() => new AddTimelineEvent(k.ids, ...timelineDeps), r),
    updateEvent: createUpdateTimelineEventHandler(() => new UpdateTimelineEvent(...timelineDeps), r),
    moveEvent: createMoveTimelineEventHandler(() => new MoveTimelineEvent(...timelineDeps), r),
    removeEvent: createDeleteTimelineEventHandler(() => new DeleteTimelineEvent(...timelineDeps), r),
    addQuestion: createAddKeyQuestionHandler(() => new AddKeyQuestion(k.ids, ...questionDeps), r),
    updateQuestion: createUpdateKeyQuestionHandler(() => new UpdateKeyQuestion(...questionDeps), r),
    reorderQuestions: createReorderKeyQuestionsHandler(() => new ReorderKeyQuestions(...questionDeps), r),
    removeQuestion: createDeleteKeyQuestionHandler(() => new DeleteKeyQuestion(...questionDeps), r),
  };
}

const write = (method: string, path: string, body: unknown = {}, actor = "editor", origin = SITE) =>
  new Request(`${SITE}${path}`, { method, headers: { Origin: origin, "Content-Type": "application/json", "x-test-actor": actor }, body: JSON.stringify(body) });
const read = (path: string, actor = "editor") => new Request(`${SITE}${path}`, { headers: { "x-test-actor": actor } });
const file = (id: string) => ({ params: Promise.resolve({ id }) });
const event = (id: string, eventId: string) => ({ params: Promise.resolve({ id, eventId }) });
const question = (id: string, questionId: string) => ({ params: Promise.resolve({ id, questionId }) });
const body = async <T = Record<string, unknown>>(response: Response) => (await response.json()) as { data: T; meta?: Record<string, unknown>; error?: { code: string } };
const NO_CONTEXT = undefined as unknown;

async function newFile(r: ReturnType<typeof routes>, input: Record<string, unknown> = {}) {
  const response = await r.create(write("POST", "/api/story-files", { nameAr: "قانون الإعلام", whereAr: "المجلس أقر القانون.", slug: "media-law", imageId: IMAGE, ...input }), NO_CONTEXT);
  return (await body<{ id: string }>(response)).data.id;
}

describe("story files routes (spec 05 §5)", () => {
  it("POST creates a draft (201), refuses bad input (422), a writer (403), no session (401) and another site (403)", async () => {
    const r = routes();
    const created = await r.create(write("POST", "/api/story-files", { nameAr: "قانون الإعلام", slug: "media-law" }), NO_CONTEXT);
    expect(created.status).toBe(201);
    expect(created.headers.get("Cache-Control")).toBe("no-store");
    expect((await body(created)).data).toMatchObject({ status: "draft", slug: "media-law" });

    expect((await r.create(write("POST", "/api/story-files", { nameAr: "ق" }), NO_CONTEXT)).status).toBe(422);
    expect((await r.create(write("POST", "/api/story-files", { slug: "media-law", nameAr: "ملف آخر" }), NO_CONTEXT)).status).toBe(409);
    expect((await r.create(write("POST", "/api/story-files", { nameAr: "ملف" }, "writer"), NO_CONTEXT)).status).toBe(403);
    expect((await r.create(write("POST", "/api/story-files", { nameAr: "ملف" }, "nobody"), NO_CONTEXT)).status).toBe(401);
    expect((await r.create(write("POST", "/api/story-files", { nameAr: "ملف" }, "editor", "https://evil.test"), NO_CONTEXT)).status).toBe(403);
  });

  it("GET lists with meta, refuses a bad page size (422) and a writer (403)", async () => {
    const r = routes();
    await newFile(r);
    const listed = await r.list(read("/api/story-files?pageSize=10"), NO_CONTEXT);
    expect(listed.status).toBe(200);
    expect((await body(listed)).meta).toEqual({ page: 1, pageSize: 10, total: 1, activeCount: 0 });
    expect((await r.list(read("/api/story-files?pageSize=500"), NO_CONTEXT)).status).toBe(422);
    expect((await r.list(read("/api/story-files", "writer"), NO_CONTEXT)).status).toBe(403);
  });

  it("GET options lets a writer pick files, and checks ids", async () => {
    const r = routes();
    const id = await newFile(r);
    expect((await body<unknown[]>(await r.options(read("/api/story-files/options", "writer"), NO_CONTEXT))).data).toHaveLength(1);
    expect((await body<unknown[]>(await r.options(read(`/api/story-files/options?ids=${id}`, "writer"), NO_CONTEXT))).data).toHaveLength(1);
    expect((await r.options(read("/api/story-files/options?ids=not-a-uuid"), NO_CONTEXT)).status).toBe(422);
  });

  it("GET slug-check answers, with 422 for a bad slug", async () => {
    const r = routes();
    await newFile(r);
    expect((await body(await r.check(read("/api/story-files/slug-check?slug=media-law"), NO_CONTEXT))).data).toMatchObject({ available: false, suggestion: "media-law-2" });
    expect((await r.check(read("/api/story-files/slug-check?slug=Bad%20Slug"), NO_CONTEXT)).status).toBe(422);
    expect((await r.check(read("/api/story-files/slug-check?slug=ok", "writer"), NO_CONTEXT)).status).toBe(403);
  });

  it("GET, PATCH and DELETE one file", async () => {
    const r = routes();
    const id = await newFile(r);
    expect((await r.get(read(`/api/story-files/${id}`), file(id))).status).toBe(200);
    expect((await r.get(read("/api/story-files/x"), file("x"))).status).toBe(422);
    expect((await r.get(read("/api/story-files/01950000-0000-7000-8000-00000000ffff"), file("01950000-0000-7000-8000-00000000ffff"))).status).toBe(404);

    const updated = await r.update(write("PATCH", `/api/story-files/${id}`, { nameEn: "Media law", whereEn: "Passed." }), file(id));
    expect((await body(updated)).data).toMatchObject({ nameEn: "Media law", readiness: { en: true } });
    expect((await r.update(write("PATCH", `/api/story-files/${id}`, { whereEn: "x", nameEn: null }), file(id))).status).toBe(422);

    expect((await r.remove(write("DELETE", `/api/story-files/${id}`), file(id))).status).toBe(403);
    expect((await r.remove(write("DELETE", `/api/story-files/${id}`, {}, "owner"), file(id))).status).toBe(204);
  });

  it("status routes: 422 STORY_FILE_NOT_READY with missing items, then make public, close, reopen, refresh; 409 on conflict", async () => {
    const r = routes();
    const draft = await newFile(r, { slug: null, imageId: null, whereAr: null });
    const notReady = await r.makePublic(write("POST", `/api/story-files/${draft}/make-public`), file(draft));
    expect(notReady.status).toBe(422);
    expect(await notReady.json()).toMatchObject({ error: { code: "STORY_FILE_NOT_READY" }, meta: { missing: ["slug", "image", "language"] } });

    const id = await newFile(r, { slug: "housing" });
    await r.addEvent(write("POST", `/api/story-files/${id}/timeline`, { eventDate: "2026-12-01", textAr: "حدث", sourceAr: "مصدر" }), file(id));
    expect((await body(await r.makePublic(write("POST", `/api/story-files/${id}/make-public`), file(id)))).data).toMatchObject({ status: "active" });
    expect((await r.reopen(write("POST", `/api/story-files/${id}/reopen`), file(id))).status).toBe(409);
    expect((await body(await r.close(write("POST", `/api/story-files/${id}/close`), file(id)))).data).toMatchObject({ status: "closed" });
    expect((await body(await r.reopen(write("POST", `/api/story-files/${id}/reopen`), file(id)))).data).toMatchObject({ status: "active" });
    expect((await r.refresh(write("POST", `/api/story-files/${id}/refresh`), file(id))).status).toBe(200);
    expect((await r.close(write("POST", `/api/story-files/${id}/close`, {}, "writer"), file(id))).status).toBe(403);
  });

  it("PUT slug needs a confirmation on a public file (422), then redirects", async () => {
    const r = routes();
    const id = await newFile(r);
    await r.addEvent(write("POST", `/api/story-files/${id}/timeline`, { eventDate: "2026-12-01", textAr: "حدث", sourceAr: "مصدر" }), file(id));
    await r.makePublic(write("POST", `/api/story-files/${id}/make-public`), file(id));

    const refused = await r.slug(write("PUT", `/api/story-files/${id}/slug`, { slug: "new-law" }), file(id));
    expect((await body(refused)).error?.code).toBe("STORY_FILE_SLUG_CHANGE_NOT_CONFIRMED");
    expect((await r.slug(write("PUT", `/api/story-files/${id}/slug`, { slug: "new-law", confirmRedirect: true }), file(id))).status).toBe(200);
    expect(r.k.redirects.rows.get("media-law")).toBe("new-law");
    expect((await r.slug(write("PUT", `/api/story-files/${id}/slug`, { slug: "Bad" }), file(id))).status).toBe(422);
  });

  it("timeline routes: add (201), edit, move (409 across days), delete (409 for linked)", async () => {
    const r = routes();
    const id = await newFile(r);
    const add = (eventDate: string) => r.addEvent(write("POST", `/api/story-files/${id}/timeline`, { eventDate, textAr: "حدث", sourceAr: "مصدر" }), file(id));
    const first = await add("2026-12-01");
    expect(first.status).toBe(201);
    const firstId = (await body<{ id: string }>(first)).data.id;
    const secondId = (await body<{ id: string }>(await add("2026-12-01"))).data.id;
    expect((await add("not-a-day")).status).toBe(422);

    const edited = await r.updateEvent(write("PATCH", `/api/story-files/${id}/timeline/${firstId}`, { isKey: true }), event(id, firstId));
    expect((await body(edited)).data).toMatchObject({ isKey: true });

    const moved = await r.moveEvent(write("POST", `/api/story-files/${id}/timeline/${secondId}/move`, { direction: "up" }), event(id, secondId));
    expect((await body<{ id: string }[]>(moved)).data.map((e) => e.id)).toEqual([secondId, firstId]);
    expect((await r.moveEvent(write("POST", `/api/story-files/${id}/timeline/${secondId}/move`, { direction: "up" }), event(id, secondId))).status).toBe(409);
    expect((await r.moveEvent(write("POST", `/api/story-files/${id}/timeline/${secondId}/move`, { direction: "sideways" }), event(id, secondId))).status).toBe(422);

    expect((await r.removeEvent(write("DELETE", `/api/story-files/${id}/timeline/${firstId}`), event(id, firstId))).status).toBe(204);
    expect((await r.removeEvent(write("DELETE", `/api/story-files/${id}/timeline/${firstId}`), event(id, firstId))).status).toBe(404);
    expect((await r.addEvent(write("POST", `/api/story-files/${id}/timeline`, { eventDate: "2026-12-01", textAr: "حدث", sourceAr: "مصدر" }, "writer"), file(id))).status).toBe(403);
  });

  it("key question routes: add (201), 422 for an unknown article, edit, reorder (422 on mismatch), delete", async () => {
    const r = routes();
    const id = await newFile(r);
    const add = (supportingArticleId: string, n: number) =>
      r.addQuestion(write("POST", `/api/story-files/${id}/questions`, { questionAr: `سؤال رقم ${n}؟`, answerAr: "جواب مباشر في جملة واحدة واضحة.", supportingArticleId }), file(id));
    const first = await add(ARTICLE, 1);
    expect(first.status).toBe(201);
    const firstId = (await body<{ id: string }>(first)).data.id;
    const secondId = (await body<{ id: string }>(await add(ARTICLE, 2))).data.id;
    expect((await body(await add("01950000-0000-7000-8000-00000000dead", 3))).error?.code).toBe("SUPPORTING_ARTICLE_NOT_USABLE");

    const edited = await r.updateQuestion(write("PATCH", `/api/story-files/${id}/questions/${firstId}`, { questionAr: "سؤال معدّل؟" }), question(id, firstId));
    expect((await body(edited)).data).toMatchObject({ questionAr: "سؤال معدّل؟" });

    const order = await r.reorderQuestions(write("PUT", `/api/story-files/${id}/questions/order`, { questionIds: [secondId, firstId] }), file(id));
    expect((await body<{ id: string }[]>(order)).data.map((q) => q.id)).toEqual([secondId, firstId]);
    expect((await r.reorderQuestions(write("PUT", `/api/story-files/${id}/questions/order`, { questionIds: [firstId] }), file(id))).status).toBe(422);

    expect((await r.removeQuestion(write("DELETE", `/api/story-files/${id}/questions/${firstId}`), question(id, firstId))).status).toBe(204);
    expect((await r.removeQuestion(write("DELETE", `/api/story-files/${id}/questions/${firstId}`), question(id, firstId))).status).toBe(404);
  });
});
