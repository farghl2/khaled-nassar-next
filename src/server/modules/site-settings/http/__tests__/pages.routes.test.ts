import { describe, expect, it } from "vitest";
import { UnauthenticatedError } from "@/server/platform/errors/application-errors";
import type { ActorResolver } from "@/server/platform/permissions/actor-resolver.port";
import { MovableClock, PassThroughTransactionRunner, RecordingAuditLog, RecordingPageRevalidator, SequentialIds } from "@/server/platform/testing/fakes";
import { Page } from "../../domain/page";
import { CreatePage, DeletePage, GetPage, ListPageRevisions, ListPages, PublishPage, RestorePageRevision, UnpublishPage, UpdatePageDraft } from "../../application/pages.use-cases";
import { FakePageRedirects, InMemoryPageRevisions, InMemoryPages } from "../../application/__tests__/fakes/in-memory-pages";
import { actorWith, owner, socialOnly } from "../../application/__tests__/site-settings-test-kit";
import {
  createCreatePageHandler,
  createDeletePageHandler,
  createGetPageHandler,
  createListPageRevisionsHandler,
  createListPagesHandler,
  createPublishPageHandler,
  createRestorePageRevisionHandler,
  createUnpublishPageHandler,
  createUpdatePageHandler,
} from "../pages.routes";

const SITE = "http://localhost:3000";
const ACTORS = { owner, socialOnly, pagesOnly: actorWith(["sitePages"], "u-pages") };
const MISSING = "01950000-0000-7000-8000-000000000099";
const text = (value: string) => [{ type: "paragraph", content: [{ text: value }] }];

function routes() {
  const pages = new InMemoryPages();
  const revisions = new InMemoryPageRevisions();
  const deps = [pages, revisions, new FakePageRedirects(), new RecordingPageRevalidator(), new RecordingAuditLog(), new PassThroughTransactionRunner(), new MovableClock(new Date("2026-12-12T10:00:00Z")), new SequentialIds()] as const;
  const resolver: ActorResolver = {
    async resolve(request: Request) {
      const name = request.headers.get("x-test-actor");
      if (name === "nobody") throw new UnauthenticatedError();
      return ACTORS[(name ?? "owner") as keyof typeof ACTORS];
    },
  };
  const r = () => resolver;
  return {
    pages,
    list: createListPagesHandler(() => new ListPages(pages), r),
    create: createCreatePageHandler(() => new CreatePage(...deps), r),
    get: createGetPageHandler(() => new GetPage(pages, revisions), r),
    update: createUpdatePageHandler(() => new UpdatePageDraft(...deps), r),
    publish: createPublishPageHandler(() => new PublishPage(...deps), r),
    unpublish: createUnpublishPageHandler(() => new UnpublishPage(...deps), r),
    remove: createDeletePageHandler(() => new DeletePage(...deps), r),
    revisions: createListPageRevisionsHandler(() => new ListPageRevisions(pages, revisions), r),
    restore: createRestorePageRevisionHandler(() => new RestorePageRevision(...deps), r),
  };
}

const get = (path: string, actor = "owner") => new Request(`${SITE}${path}`, { headers: { "x-test-actor": actor } });
const send = (method: string, path: string, body: unknown, actor = "owner") =>
  new Request(`${SITE}${path}`, { method, headers: { "x-test-actor": actor, Origin: SITE, "Content-Type": "application/json" }, body: JSON.stringify(body) });
const page = (id: string) => ({ params: Promise.resolve({ id }) });
const json = async (response: Response) => (await response.json()) as { data: Record<string, unknown> & { id: string }; error?: { code: string; fieldErrors?: Record<string, string[]> }; meta?: Record<string, unknown> };

describe("pages routes (spec 08 §5)", () => {
  it("POST /api/pages: 201 draft; 422 bad slug; 409 taken; 403 without sitePages; 401 signed out", async () => {
    const r = routes();
    const created = await r.create(send("POST", "/api/pages", { titleAr: "صفحة", titleEn: "Page", slug: "my-page" }, "pagesOnly"), undefined);
    expect(created.status).toBe(201);
    expect((await json(created)).data).toMatchObject({ kind: "custom", status: "draft", slug: "my-page" });
    expect((await r.create(send("POST", "/api/pages", { titleAr: "a", titleEn: "b", slug: "My Page" }), undefined)).status).toBe(422);
    const taken = await r.create(send("POST", "/api/pages", { titleAr: "a", titleEn: "b", slug: "my-page" }), undefined);
    expect([taken.status, (await json(taken)).error?.code]).toEqual([409, "PAGE_SLUG_TAKEN"]);
    expect((await r.create(send("POST", "/api/pages", { titleAr: "a", titleEn: "b", slug: "other" }, "socialOnly"), undefined)).status).toBe(403);
    expect((await r.list(get("/api/pages", "nobody"), undefined)).status).toBe(401);
  });

  it("PATCH, publish, unpublish, revisions and restore", async () => {
    const r = routes();
    const { id } = (await json(await r.create(send("POST", "/api/pages", { titleAr: "صفحة", titleEn: "Page", slug: "flow" }), undefined))).data;
    expect((await r.update(send("PATCH", `/api/pages/${id}`, {}), page(id))).status).toBe(422);
    expect((await r.update(send("PATCH", `/api/pages/${id}`, { bodyAr: [{ type: "table", head: [], rows: [] }] }), page(id))).status).toBe(422);

    const incomplete = await r.publish(send("POST", `/api/pages/${id}/publish`, {}), page(id));
    expect([incomplete.status, (await json(incomplete)).error?.code]).toEqual([422, "PAGE_INCOMPLETE"]);

    expect((await r.update(send("PATCH", `/api/pages/${id}`, { bodyAr: text("نص"), bodyEn: text("Text") }), page(id))).status).toBe(200);
    const published = await r.publish(send("POST", `/api/pages/${id}/publish`, {}), page(id));
    expect((await json(published)).data).toMatchObject({ status: "published", revisionsCount: 1 });

    const listed = await json(await r.revisions(get(`/api/pages/${id}/revisions`), page(id)));
    expect(listed.meta).toMatchObject({ total: 1 });
    const revisionId = (listed.data as unknown as { id: string }[])[0]!.id;

    expect((await r.unpublish(send("POST", `/api/pages/${id}/unpublish`, {}), page(id))).status).toBe(200);
    const restored = await r.restore(send("POST", `/api/pages/${id}/revisions/${revisionId}/restore`, {}), { params: Promise.resolve({ id, revisionId }) });
    expect(restored.status).toBe(200);
    expect((await r.get(get(`/api/pages/${MISSING}`), page(MISSING))).status).toBe(404);
  });

  it("DELETE: 204 for a custom page; 409 PAGE_REQUIRED for a built-in page", async () => {
    const r = routes();
    const { id } = (await json(await r.create(send("POST", "/api/pages", { titleAr: "صفحة", titleEn: "Page", slug: "temp" }), undefined))).data;
    expect((await r.remove(send("DELETE", `/api/pages/${id}`, {}), page(id))).status).toBe(204);
    await r.pages.save(Page.seedBuiltIn({ id: MISSING, kind: "privacy", content: { titleAr: "", titleEn: "", bodyAr: [], bodyEn: [] }, now: new Date() }));
    const refused = await r.remove(send("DELETE", `/api/pages/${MISSING}`, {}), page(MISSING));
    expect([refused.status, (await json(refused)).error?.code]).toEqual([409, "PAGE_REQUIRED"]);
  });

  it("refuses writes from another origin", async () => {
    const r = routes();
    const request = new Request(`${SITE}/api/pages`, { method: "POST", headers: { Origin: "https://evil.example", "Content-Type": "application/json" }, body: "{}" });
    expect((await r.create(request, undefined)).status).toBe(403);
  });
});
