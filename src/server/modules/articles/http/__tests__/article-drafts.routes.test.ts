import { describe, expect, it } from "vitest";
import { UnauthenticatedError } from "@/server/platform/errors/application-errors";
import type { TransactionRunner } from "@/server/platform/database/transaction-runner.port";
import type { ActorResolver } from "@/server/platform/permissions/actor-resolver.port";
import { MovableClock, RecordingAuditLog, SequentialIds } from "@/server/platform/testing/fakes";
import { ArticleEditorAssembler } from "../../application/article-editor-view";
import { ChangeSlug } from "../../application/change-slug.use-case";
import { CheckSlug } from "../../application/check-slug.use-case";
import { CreateArticle } from "../../application/create-article.use-case";
import { GetArticleForEditing } from "../../application/get-article-for-editing.use-case";
import { HoldEditLock } from "../../application/hold-edit-lock.use-case";
import { ListArticles } from "../../application/list-articles.use-case";
import { NoArticleViews } from "../../application/ports/article-ports";
import { ReleaseEditLock } from "../../application/release-edit-lock.use-case";
import { SaveVersion } from "../../application/save-version.use-case";
import { SaveWorkingCopy } from "../../application/save-working-copy.use-case";
import { ArticleSlugAvailability } from "../../application/slug-availability";
import { UpdateArticleSettings } from "../../application/update-article-settings.use-case";
import { AfterPublicChange } from "../../application/after-public-change";
import { actorFor, FakeMedia, FakeRedirects, FakeTaxonomy, RecordingRefresh } from "../../application/__tests__/fakes/fake-ports";
import { InMemoryArticleRepository, InMemoryRevisionRepository } from "../../application/__tests__/fakes/in-memory-articles";
import {
  createChangeSlugHandler,
  createCheckSlugHandler,
  createCreateArticleHandler,
  createEditLockHandlers,
  createGetArticleHandler,
  createListArticlesHandler,
  createSaveVersionHandler,
  createSaveWorkingCopyHandler,
  createUpdateArticleSettingsHandler,
} from "../article-drafts.routes";

const SITE = "http://localhost:3000";
const SECTION = "00000000-0000-7000-8000-0000000000a1";

function build() {
  const articles = new InMemoryArticleRepository();
  const taxonomy = new FakeTaxonomy();
  taxonomy.sections.set(SECTION, { id: SECTION, slug: "economy", nameAr: "اقتصاد", nameEn: "Economy" });
  const media = new FakeMedia();
  const audit = new RecordingAuditLog();
  const clock = new MovableClock(new Date("2026-12-03T08:00:00Z"));
  const tx: TransactionRunner = { run: (work) => work() };
  const editor = new ArticleEditorAssembler(taxonomy, media);
  const slugs = new ArticleSlugAvailability(articles);
  const ids = new SequentialIds();
  const actors: ActorResolver = {
    async resolve(request: Request) {
      const role = request.headers.get("x-test-actor") ?? "owner";
      if (role === "anon") throw new UnauthenticatedError();
      return actorFor(role as "owner" | "writer" | "analyst");
    },
  };
  const a = () => actors;
  return {
    list: createListArticlesHandler(() => new ListArticles(articles, new NoArticleViews()), a),
    create: createCreateArticleHandler(() => new CreateArticle(articles, taxonomy, editor, audit, tx, ids, clock), a),
    get: createGetArticleHandler(() => new GetArticleForEditing(articles, editor), a),
    settings: createUpdateArticleSettingsHandler(() => new UpdateArticleSettings(articles, taxonomy, media, editor, audit, tx, clock), a),
    slug: createChangeSlugHandler(() => new ChangeSlug(articles, slugs, new FakeRedirects(), editor, new AfterPublicChange(articles, new RecordingRefresh(), clock), audit, tx, clock), a),
    check: createCheckSlugHandler(() => new CheckSlug(articles, slugs), a),
    save: createSaveWorkingCopyHandler(() => new SaveWorkingCopy(articles, media, editor, tx, clock), a),
    lock: createEditLockHandlers(() => new HoldEditLock(articles, clock), () => new ReleaseEditLock(articles), a),
    version: createSaveVersionHandler(() => new SaveVersion(articles, new InMemoryRevisionRepository(), audit, tx, ids, clock), a),
  };
}

const req = (method: string, path: string, body?: unknown, actor = "owner", origin = SITE) =>
  new Request(`${SITE}${path}`, {
    method,
    headers: { "content-type": "application/json", "x-test-actor": actor, ...(method === "GET" ? {} : { Origin: origin }) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
const params = <T>(value: T) => ({ params: Promise.resolve(value) });

async function createDraft(routes: ReturnType<typeof build>, actor = "owner") {
  const response = await routes.create(req("POST", "/api/articles", { language: "ar", sectionId: SECTION }, actor));
  return (await response.json()).data as { id: string; translations: { workingVersion: number }[] };
}

describe("articles draft routes (spec 03 §5)", () => {
  it("creates a draft (201) and refuses bad input, missing sign-in, other sites and missing permission", async () => {
    const routes = build();
    const created = await routes.create(req("POST", "/api/articles", { language: "ar", sectionId: SECTION }));
    expect(created.status).toBe(201);
    expect((await created.json()).data).toMatchObject({ sectionId: SECTION, translations: [{ status: "draft" }] });

    const invalid = await routes.create(req("POST", "/api/articles", { language: "fr" }));
    expect(invalid.status).toBe(422);
    expect((await invalid.json()).error.fieldErrors).toHaveProperty("language");
    expect((await routes.create(req("POST", "/api/articles", { language: "ar" }, "anon"))).status).toBe(401);
    expect((await routes.create(req("POST", "/api/articles", { language: "ar" }, "owner", "https://evil.example"))).status).toBe(403);
    expect((await routes.create(req("POST", "/api/articles", { language: "ar" }, "analyst"))).status).toBe(403);
    const unknownSection = await routes.create(req("POST", "/api/articles", { language: "ar", sectionId: "00000000-0000-7000-8000-0000000000ff" }));
    expect(unknownSection.status).toBe(422);
  });

  it("lists with meta, gets one, and answers 404 for a missing or other writer's article", async () => {
    const routes = build();
    const draft = await createDraft(routes);
    const list = await routes.list(req("GET", "/api/articles?missingTranslation=true&page=1"));
    expect(list.headers.get("Cache-Control")).toBe("no-store");
    expect(await list.json()).toMatchObject({ data: [{ id: draft.id }], meta: { total: 1, waitingForReview: 0 } });
    expect((await routes.list(req("GET", "/api/articles?pageSize=51"))).status).toBe(422);
    expect((await routes.list(req("GET", "/api/articles", undefined, "analyst"))).status).toBe(403);

    expect((await routes.get(req("GET", `/api/articles/${draft.id}`), params({ id: draft.id }))).status).toBe(200);
    expect((await routes.get(req("GET", `/api/articles/${draft.id}`, undefined, "writer"), params({ id: draft.id }))).status).toBe(404);
    expect((await routes.get(req("GET", "/api/articles/x"), params({ id: "x" }))).status).toBe(422);
  });

  it("autosaves with the base version, and answers 409 on a stale one and 423 for another tab", async () => {
    const routes = build();
    const draft = await createDraft(routes);
    const path = `/api/articles/${draft.id}/translations/ar`;
    const p = params({ id: draft.id, language: "ar" });
    const ok = await routes.save(req("PATCH", path, { baseVersion: 0, lockToken: "tab-1-token", title: "عنوان" }), p);
    expect(ok.status).toBe(200);
    expect((await ok.json()).data).toMatchObject({ workingVersion: 1 });
    expect((await routes.save(req("PATCH", path, { baseVersion: 0, lockToken: "tab-1-token", title: "x" }), p)).status).toBe(409);
    expect((await routes.save(req("PATCH", path, { baseVersion: 1, lockToken: "tab-2-token", title: "x" }), p)).status).toBe(423);
    const badVideo = await routes.save(req("PATCH", path, { baseVersion: 1, lockToken: "tab-1-token", body: [{ type: "video", url: "https://vimeo.com/1" }] }), p);
    expect((await badVideo.json()).error.code).toBe("ARTICLE_VIDEO_URL_NOT_ALLOWED");
    expect((await routes.save(req("PATCH", path, { baseVersion: 1 }), p)).status).toBe(422);
    expect((await routes.save(req("PATCH", path, { baseVersion: 1, lockToken: "tab-1-token" }), params({ id: draft.id, language: "fr" }))).status).toBe(422);
  });

  it("changes shared settings with warnings, sets and checks the slug, holds the lock and saves a version", async () => {
    const routes = build();
    const draft = await createDraft(routes);
    const settings = await routes.settings(req("PATCH", `/api/articles/${draft.id}`, { featuredImageId: "00000000-0000-7000-8000-0000000000f1" }), params({ id: draft.id }));
    expect((await settings.json()).error.code).toBe("ARTICLE_MEDIA_NOT_USABLE");
    const typed = await routes.settings(req("PATCH", `/api/articles/${draft.id}`, { type: "analysis" }), params({ id: draft.id }));
    expect(await typed.json()).toMatchObject({ data: { type: "analysis" }, meta: { warnings: [] } });

    const slug = await routes.slug(req("PUT", `/api/articles/${draft.id}/slug`, { slug: "Media Law" }), params({ id: draft.id }));
    expect((await slug.json()).data.slug).toBe("media-law");
    const check = await routes.check(req("GET", "/api/articles/slug-check?slug=media-law"));
    expect((await check.json()).data).toEqual({ slug: "media-law", available: false, suggestion: "media-law-2" });
    expect((await routes.check(req("GET", "/api/articles/slug-check?slug=قانون"))).status).toBe(422);

    const p = params({ id: draft.id, language: "ar" });
    const held = await routes.lock.POST(req("POST", `/api/articles/${draft.id}/translations/ar/lock`, { lockToken: "tab-1-token" }), p);
    expect((await held.json()).data.lockedUntil).toBe("2026-12-03T08:02:00.000Z");
    expect((await routes.lock.DELETE(req("DELETE", `/api/articles/${draft.id}/translations/ar/lock`, { lockToken: "tab-1-token" }), p)).status).toBe(204);
    const version = await routes.version(req("POST", `/api/articles/${draft.id}/translations/ar/versions`, { note: "before edits" }), p);
    expect(version.status).toBe(201);
    expect((await version.json()).data).toMatchObject({ version: 1, kind: "draft", note: "before edits" });
  });
});
