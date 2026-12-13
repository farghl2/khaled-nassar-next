import { describe, expect, it } from "vitest";
import { UnauthenticatedError } from "@/server/platform/errors/application-errors";
import type { ActorResolver } from "@/server/platform/permissions/actor-resolver.port";
import { CancelBriefSchedule, PublishBrief, ScheduleBrief, UnpublishBrief } from "../../application/brief-publishing.use-cases";
import { CreateBrief } from "../../application/create-brief.use-case";
import { DeleteBrief } from "../../application/delete-brief.use-case";
import { GetBrief } from "../../application/get-brief.use-case";
import { ListBriefs } from "../../application/list-briefs.use-case";
import { SaveBrief } from "../../application/save-brief.use-case";
import { SearchBriefArticles } from "../../application/search-brief-articles.use-case";
import { checklistAnswers } from "../../application/__tests__/fakes/in-memory-brief";
import { briefEditor, briefKit, items, owner, writer } from "../../application/__tests__/brief-test-kit";
import {
  createBriefArticleOptionsHandler,
  createBriefStatusHandler,
  createCreateBriefHandler,
  createDeleteBriefHandler,
  createGetBriefHandler,
  createListBriefsHandler,
  createPublishBriefHandler,
  createSaveBriefHandler,
  createScheduleBriefHandler,
} from "../brief.routes";

const SITE = "http://localhost:3000";
const ACTORS = { owner, briefEditor, writer };
const ARTICLE = "01950000-0000-7000-8000-0000000000a1";
const UNKNOWN = "01950000-0000-7000-8000-0000000000ff";

function routes() {
  const k = briefKit();
  k.articles.add(ARTICLE, ["ar"]);
  const resolver: ActorResolver = {
    async resolve(request: Request) {
      const name = request.headers.get("x-test-actor");
      if (name === "nobody") throw new UnauthenticatedError();
      return ACTORS[(name ?? "briefEditor") as keyof typeof ACTORS];
    },
  };
  const r = () => resolver;
  return {
    k,
    list: createListBriefsHandler(() => new ListBriefs(k.briefs, k.publishDue, k.clock), r),
    create: createCreateBriefHandler(() => new CreateBrief(k.briefs, k.views, k.audit, k.tx, k.clock, k.ids), r),
    get: createGetBriefHandler(() => new GetBrief(k.briefs, k.publishDue, k.views, k.clock), r),
    save: createSaveBriefHandler(() => new SaveBrief(k.briefs, k.articles, k.media, k.views, k.after, k.audit, k.tx, k.clock), r),
    remove: createDeleteBriefHandler(() => new DeleteBrief(k.briefs, k.media, k.after, k.audit, k.tx, k.clock), r),
    schedule: createScheduleBriefHandler(() => new ScheduleBrief(k.briefs, k.checklist, k.settings, k.views, k.after, k.audit, k.tx, k.clock), r),
    publish: createPublishBriefHandler(() => new PublishBrief(k.briefs, k.checklist, k.views, k.after, k.audit, k.tx, k.clock), r),
    cancel: createBriefStatusHandler(() => new CancelBriefSchedule(k.briefs, k.views, k.after, k.audit, k.tx, k.clock), r),
    unpublish: createBriefStatusHandler(() => new UnpublishBrief(k.briefs, k.views, k.after, k.audit, k.tx, k.clock), r),
    options: createBriefArticleOptionsHandler(() => new SearchBriefArticles(k.articles), r),
  };
}

const write = (method: string, path: string, body: unknown = {}, actor = "briefEditor", origin = SITE) =>
  new Request(`${SITE}${path}`, { method, headers: { Origin: origin, "Content-Type": "application/json", "x-test-actor": actor }, body: JSON.stringify(body) });
const read = (path: string, actor = "briefEditor") => new Request(`${SITE}${path}`, { headers: { "x-test-actor": actor } });
const brief = (id: string) => ({ params: Promise.resolve({ id }) });
const body = async <T = Record<string, unknown>>(response: Response) =>
  (await response.json()) as { data: T; meta?: Record<string, unknown>; error?: { code: string; fieldErrors?: Record<string, string[]> } };
const NO_CONTEXT = undefined as unknown;

/** Tomorrow's Arabic brief with three items; returns its id and version. */
async function newBrief(r: ReturnType<typeof routes>) {
  const created = await body<{ id: string; version: string }>(await r.create(write("POST", "/api/briefs", { language: "ar", briefDate: "2026-12-02" }), NO_CONTEXT));
  const saved = await body<{ id: string; version: string }>(await r.save(write("PATCH", `/api/briefs/${created.data.id}`, { version: created.data.version, items: items(3) }), brief(created.data.id)));
  return saved.data;
}

describe("brief routes (spec 06 §5)", () => {
  it("POST creates a draft (201), refuses bad input (422), a duplicate (409 with meta.id), no permission (403), no session (401) and another site (403)", async () => {
    const r = routes();
    const created = await r.create(write("POST", "/api/briefs", { language: "ar", briefDate: "2026-12-02" }), NO_CONTEXT);
    expect(created.status).toBe(201);
    expect(created.headers.get("Cache-Control")).toBe("no-store");
    const { data } = await body<{ id: string }>(created);
    expect(data).toMatchObject({ status: "draft", briefDate: "2026-12-02", items: [] });

    expect((await r.create(write("POST", "/api/briefs", { language: "fr" }), NO_CONTEXT)).status).toBe(422);
    const duplicate = await r.create(write("POST", "/api/briefs", { language: "ar", briefDate: "2026-12-02" }), NO_CONTEXT);
    expect(duplicate.status).toBe(409);
    expect(await duplicate.json()).toMatchObject({ error: { code: "BRIEF_EXISTS" }, meta: { id: data.id } });
    expect((await r.create(write("POST", "/api/briefs", { language: "ar" }, "writer"), NO_CONTEXT)).status).toBe(403);
    expect((await r.create(write("POST", "/api/briefs", { language: "ar" }, "nobody"), NO_CONTEXT)).status).toBe(401);
    expect((await r.create(write("POST", "/api/briefs", { language: "ar" }, "briefEditor", "https://evil.test"), NO_CONTEXT)).status).toBe(403);
  });

  it("GET lists with meta, refuses a bad page size (422) and a writer (403)", async () => {
    const r = routes();
    await newBrief(r);
    const listed = await r.list(read("/api/briefs?pageSize=10&language=ar"), NO_CONTEXT);
    expect(listed.status).toBe(200);
    expect((await body<unknown[]>(listed)).meta).toEqual({ page: 1, pageSize: 10, total: 1 });
    expect((await r.list(read("/api/briefs?pageSize=500"), NO_CONTEXT)).status).toBe(422);
    expect((await r.list(read("/api/briefs", "writer"), NO_CONTEXT)).status).toBe(403);
  });

  it("GET /[id] answers the brief, 404 for an unknown one and 422 for a bad id", async () => {
    const r = routes();
    const { id } = await newBrief(r);
    expect((await body(await r.get(read(`/api/briefs/${id}`), brief(id)))).data).toMatchObject({ id, items: [{ position: 1 }, { position: 2 }, { position: 3 }] });
    const missing = await r.get(read(`/api/briefs/${UNKNOWN}`), brief(UNKNOWN));
    expect(missing.status).toBe(404);
    expect((await body(missing)).error?.code).toBe("BRIEF_NOT_FOUND");
    expect((await r.get(read("/api/briefs/nope"), brief("nope"))).status).toBe(422);
    expect((await r.get(read(`/api/briefs/${id}`, "writer"), brief(id))).status).toBe(403);
  });

  it("PATCH saves items, refuses a stale version (409), 6 items (422 BRIEF_ITEM_COUNT), an unpublished article on its field, and bad input", async () => {
    const r = routes();
    const { id, version } = await newBrief(r);
    r.k.clock.advance(1000);
    const linked = await r.save(write("PATCH", `/api/briefs/${id}`, { version, items: [{ ...items(1)[0], articleId: ARTICLE }] }), brief(id));
    expect(linked.status).toBe(200);
    expect((await body<{ items: { articleTitle: string }[] }>(linked)).data.items[0]?.articleTitle).toBe(`Title ${ARTICLE}`);

    expect((await body(await r.save(write("PATCH", `/api/briefs/${id}`, { version, items: items(3) }), brief(id)))).error?.code).toBe("BRIEF_CHANGED");
    const current = (await body<{ version: string }>(await r.get(read(`/api/briefs/${id}`), brief(id)))).data.version;
    const six = await r.save(write("PATCH", `/api/briefs/${id}`, { version: current, items: items(6) }), brief(id));
    expect(six.status).toBe(422);
    expect((await body(six)).error).toMatchObject({ code: "BRIEF_ITEM_COUNT", fieldErrors: { items: ["count"] } });
    const notPublished = await r.save(write("PATCH", `/api/briefs/${id}`, { version: current, items: [{ ...items(1)[0], articleId: UNKNOWN }] }), brief(id));
    expect((await body(notPublished)).error).toMatchObject({ code: "BRIEF_ARTICLE_NOT_PUBLISHED", fieldErrors: { "items.0.articleId": ["not_published"] } });
    const invalid = await r.save(write("PATCH", `/api/briefs/${id}`, { version: "yesterday" }), brief(id));
    expect(invalid.status).toBe(422);
    expect((await body(invalid)).error?.fieldErrors).toHaveProperty("version");
    expect((await r.save(write("PATCH", `/api/briefs/${id}`, { version: current }, "writer"), brief(id))).status).toBe(403);
  });

  it("POST schedule and publish run the checklist; cancel-schedule and unpublish move it back", async () => {
    const r = routes();
    const { id } = await newBrief(r);
    const incomplete = await r.schedule(write("POST", `/api/briefs/${id}/schedule`, { checklist: [] }), brief(id));
    expect(incomplete.status).toBe(422);
    expect((await body(incomplete)).error?.code).toBe("ARTICLE_CHECKLIST_INCOMPLETE");
    expect((await r.schedule(write("POST", `/api/briefs/${id}/schedule`, { checklist: "yes" }), brief(id))).status).toBe(422);
    const badTime = await r.schedule(write("POST", `/api/briefs/${id}/schedule`, { scheduledAt: "2026-12-05T04:00:00Z", checklist: checklistAnswers() }), brief(id));
    expect((await body(badTime)).error).toMatchObject({ code: "BRIEF_SCHEDULE_INVALID", fieldErrors: { scheduledAt: ["invalid"] } });

    const scheduled = await r.schedule(write("POST", `/api/briefs/${id}/schedule`, { checklist: checklistAnswers() }), brief(id));
    expect((await body(scheduled)).data).toMatchObject({ status: "scheduled", scheduledAt: "2026-12-02T04:00:00.000Z" });
    expect((await body(await r.cancel(write("POST", `/api/briefs/${id}/cancel-schedule`), brief(id)))).data).toMatchObject({ status: "draft" });
    const again = await r.cancel(write("POST", `/api/briefs/${id}/cancel-schedule`), brief(id));
    expect(again.status).toBe(409);
    expect((await body(again)).error?.code).toBe("BRIEF_WRONG_STATE");

    const published = await r.publish(write("POST", `/api/briefs/${id}/publish`, { checklist: checklistAnswers(true), confirmRisky: true }), brief(id));
    expect((await body(published)).data).toMatchObject({ status: "published", distribution: { publicUrl: "https://site.test/ar/brief/2026-12-02" } });
    expect((await r.publish(write("POST", `/api/briefs/${id}/publish`, { checklist: checklistAnswers() }, "writer"), brief(id))).status).toBe(403);
    expect((await body(await r.unpublish(write("POST", `/api/briefs/${id}/unpublish`), brief(id)))).data).toMatchObject({ status: "draft" });
  });

  it("DELETE removes a draft (204) and refuses a published brief (409 BRIEF_PUBLISHED)", async () => {
    const r = routes();
    const { id } = await newBrief(r);
    await r.publish(write("POST", `/api/briefs/${id}/publish`, { checklist: checklistAnswers() }), brief(id));
    const refused = await r.remove(write("DELETE", `/api/briefs/${id}`), brief(id));
    expect(refused.status).toBe(409);
    expect((await body(refused)).error?.code).toBe("BRIEF_PUBLISHED");
    await r.unpublish(write("POST", `/api/briefs/${id}/unpublish`), brief(id));
    expect((await r.remove(write("DELETE", `/api/briefs/${id}`, {}, "writer"), brief(id))).status).toBe(403);
    expect((await r.remove(write("DELETE", `/api/briefs/${id}`), brief(id))).status).toBe(204);
  });

  it("GET article-options searches published articles with the prefill; language is required", async () => {
    const r = routes();
    const found = await r.options(read("/api/briefs/article-options?language=ar&q=title"), NO_CONTEXT);
    expect((await body(found)).data).toEqual([
      { articleId: ARTICLE, slug: `article-${ARTICLE}`, title: `Title ${ARTICLE}`, publishedAt: "2026-11-30T09:00:00.000Z", prefill: { whatHappened: `First point ${ARTICLE}`, whyItMatters: `Matters ${ARTICLE}` } },
    ]);
    expect((await r.options(read("/api/briefs/article-options?q=x"), NO_CONTEXT)).status).toBe(422);
    expect((await r.options(read("/api/briefs/article-options?language=ar", "writer"), NO_CONTEXT)).status).toBe(403);
  });
});
