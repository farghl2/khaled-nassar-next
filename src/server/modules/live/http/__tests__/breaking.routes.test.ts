import { describe, expect, it } from "vitest";
import { UnauthenticatedError } from "@/server/platform/errors/application-errors";
import type { ActorResolver } from "@/server/platform/permissions/actor-resolver.port";
import { BREAKING_AR, BREAKING_BOTH, NEWS_AR, breakingKit, breakingReporter, hoursFromNow, owner, writer } from "../../application/__tests__/live-test-kit";
import {
  createBreakingArticleOptionsHandler,
  createChangeBreakingHandler,
  createGetCurrentBreakingHandler,
  createHideBreakingHandler,
  createListBreakingHandler,
  createPublicBreakingHandler,
  createShowBreakingHandler,
} from "../breaking.routes";

const SITE = "http://localhost:3000";
const ACTORS = { owner, breakingReporter, writer };

function routes() {
  const k = breakingKit();
  const resolver: ActorResolver = {
    async resolve(request: Request) {
      const name = request.headers.get("x-test-actor");
      if (name === "nobody") throw new UnauthenticatedError();
      return ACTORS[(name ?? "breakingReporter") as keyof typeof ACTORS];
    },
  };
  const r = () => resolver;
  return {
    k,
    current: createGetCurrentBreakingHandler(() => k.current, r),
    list: createListBreakingHandler(() => k.history, r),
    show: createShowBreakingHandler(() => k.show, r),
    change: createChangeBreakingHandler(() => k.change, r),
    hide: createHideBreakingHandler(() => k.hide, r),
    options: createBreakingArticleOptionsHandler(() => k.searchArticles, r),
    publicBanner: createPublicBreakingHandler(() => k.getPublic),
  };
}

const write = (method: string, path: string, body: unknown = {}, actor = "breakingReporter", origin = SITE) =>
  new Request(`${SITE}${path}`, { method, headers: { Origin: origin, "Content-Type": "application/json", "x-test-actor": actor }, body: JSON.stringify(body) });
const read = (path: string, actor = "breakingReporter") => new Request(`${SITE}${path}`, { headers: { "x-test-actor": actor } });
const withId = (id: string) => ({ params: Promise.resolve({ id }) });
const body = async <T = Record<string, unknown>>(response: Response) =>
  (await response.json()) as { data: T; meta?: Record<string, unknown>; error?: { code: string; fieldErrors?: Record<string, string[]> } };
const NO_CONTEXT = undefined as unknown;
const UNKNOWN_ID = "01950000-0000-7000-8000-0000000000ff";

describe("breaking routes (spec 06 §5)", () => {
  it("POST shows a banner (201), refuses bad input (422), a news article (422), a bad duration (422), no permission (403), no session (401) and another site (403)", async () => {
    const r = routes();

    const shown = await r.show(write("POST", "/api/breaking", { language: "ar", articleId: BREAKING_AR, durationHours: 3 }), NO_CONTEXT);
    expect(shown.status).toBe(201);
    expect(shown.headers.get("Cache-Control")).toBe("no-store");
    expect((await body(shown)).data).toMatchObject({ language: "ar", articleId: BREAKING_AR, endsAt: hoursFromNow(3).toISOString(), isActive: true });

    const invalid = await r.show(write("POST", "/api/breaking", { language: "fr", articleId: "x", durationHours: 2 }), NO_CONTEXT);
    expect(invalid.status).toBe(422);
    expect((await body(invalid)).error?.fieldErrors).toEqual(expect.objectContaining({ language: expect.any(Array), articleId: expect.any(Array), durationHours: expect.any(Array) }));

    const news = await r.show(write("POST", "/api/breaking", { language: "ar", articleId: NEWS_AR, replaceCurrent: true }), NO_CONTEXT);
    expect(news.status).toBe(422);
    expect((await body(news)).error).toMatchObject({ code: "BREAKING_TARGET_INVALID", fieldErrors: { articleId: ["invalid_target"] } });

    const tooLong = await r.show(write("POST", "/api/breaking", { language: "ar", articleId: BREAKING_AR, endsAt: hoursFromNow(80).toISOString(), replaceCurrent: true }), NO_CONTEXT);
    expect(tooLong.status).toBe(422);
    expect((await body(tooLong)).error?.code).toBe("BREAKING_DURATION_INVALID");

    expect((await r.show(write("POST", "/api/breaking", { language: "ar", articleId: BREAKING_AR }, "writer"), NO_CONTEXT)).status).toBe(403);
    expect((await r.show(write("POST", "/api/breaking", { language: "ar", articleId: BREAKING_AR }, "nobody"), NO_CONTEXT)).status).toBe(401);
    const otherSite = await r.show(write("POST", "/api/breaking", { language: "ar", articleId: BREAKING_AR }, "breakingReporter", "https://evil.test"), NO_CONTEXT);
    expect(otherSite.status).toBe(403);
    expect((await body(otherSite)).error?.code).toBe("BAD_ORIGIN");
  });

  it("POST with a banner on answers 409 BREAKING_ACTIVE with meta.current, and replaces with replaceCurrent", async () => {
    const r = routes();
    const first = await body<{ id: string }>(await r.show(write("POST", "/api/breaking", { language: "ar", articleId: BREAKING_AR }), NO_CONTEXT));

    const conflict = await r.show(write("POST", "/api/breaking", { language: "ar", articleId: BREAKING_BOTH }), NO_CONTEXT);
    expect(conflict.status).toBe(409);
    const conflictBody = await body(conflict);
    expect(conflictBody.error?.code).toBe("BREAKING_ACTIVE");
    expect(conflictBody.meta).toMatchObject({ current: { id: first.data.id, articleId: BREAKING_AR, headline: `Title ${BREAKING_AR}` } });

    const replaced = await r.show(write("POST", "/api/breaking", { language: "ar", articleId: BREAKING_BOTH, replaceCurrent: true }), NO_CONTEXT);
    expect(replaced.status).toBe(201);
    expect((await body(replaced)).data).toMatchObject({ articleId: BREAKING_BOTH });
  });

  it("GET current answers the banner or null, and refuses a bad language (422) and no permission (403)", async () => {
    const r = routes();
    expect((await body(await r.current(read("/api/breaking/current?language=ar"), NO_CONTEXT))).data).toBeNull();
    await r.show(write("POST", "/api/breaking", { language: "ar", articleId: BREAKING_AR }), NO_CONTEXT);

    const current = await r.current(read("/api/breaking/current?language=ar"), NO_CONTEXT);
    expect(current.status).toBe(200);
    expect((await body(current)).data).toMatchObject({ articleId: BREAKING_AR, href: `/ar/articles/article-${BREAKING_AR}` });
    const invalid = await r.current(read("/api/breaking/current?language=xx"), NO_CONTEXT);
    expect(invalid.status).toBe(422);
    expect((await body(invalid)).error?.fieldErrors).toHaveProperty("language");
    expect((await r.current(read("/api/breaking/current?language=ar", "writer"), NO_CONTEXT)).status).toBe(403);
  });

  it("GET list answers the history with meta, and refuses a bad page (422)", async () => {
    const r = routes();
    await r.show(write("POST", "/api/breaking", { language: "ar", articleId: BREAKING_AR }), NO_CONTEXT);
    const listed = await r.list(read("/api/breaking?language=ar&page=1&pageSize=10"), NO_CONTEXT);
    expect(listed.status).toBe(200);
    const listedBody = await body<unknown[]>(listed);
    expect(listedBody.data).toHaveLength(1);
    expect(listedBody.meta).toEqual({ page: 1, pageSize: 10, total: 1 });
    expect((await r.list(read("/api/breaking?page=0"), NO_CONTEXT)).status).toBe(422);
    expect((await r.list(read("/api/breaking", "writer"), NO_CONTEXT)).status).toBe(403);
  });

  it("PATCH changes the end (200), refuses an unknown banner (404), a bad id or duration (422) and no permission (403)", async () => {
    const r = routes();
    const { data } = await body<{ id: string }>(await r.show(write("POST", "/api/breaking", { language: "ar", articleId: BREAKING_AR }), NO_CONTEXT));

    const changed = await r.change(write("PATCH", `/api/breaking/${data.id}`, { durationHours: 12 }), withId(data.id));
    expect(changed.status).toBe(200);
    expect((await body(changed)).data).toMatchObject({ endsAt: hoursFromNow(12).toISOString() });

    expect((await r.change(write("PATCH", `/api/breaking/${UNKNOWN_ID}`, { durationHours: 1 }), withId(UNKNOWN_ID))).status).toBe(404);
    expect((await r.change(write("PATCH", "/api/breaking/nope", { durationHours: 1 }), withId("nope"))).status).toBe(422);
    expect((await r.change(write("PATCH", `/api/breaking/${data.id}`, { durationHours: 5 }), withId(data.id))).status).toBe(422);
    expect((await r.change(write("PATCH", `/api/breaking/${data.id}`, { durationHours: 1 }, "writer"), withId(data.id))).status).toBe(403);
  });

  it("POST hide ends the banner (200), then answers 409 BREAKING_NOT_ACTIVE; unknown 404; no permission 403", async () => {
    const r = routes();
    const { data } = await body<{ id: string }>(await r.show(write("POST", "/api/breaking", { language: "ar", articleId: BREAKING_AR }), NO_CONTEXT));

    const hidden = await r.hide(write("POST", `/api/breaking/${data.id}/hide`), withId(data.id));
    expect(hidden.status).toBe(200);
    expect((await body(hidden)).data).toMatchObject({ isActive: false });
    const again = await r.hide(write("POST", `/api/breaking/${data.id}/hide`), withId(data.id));
    expect(again.status).toBe(409);
    expect((await body(again)).error?.code).toBe("BREAKING_NOT_ACTIVE");
    expect((await r.hide(write("POST", `/api/breaking/${UNKNOWN_ID}/hide`), withId(UNKNOWN_ID))).status).toBe(404);
    expect((await r.hide(write("POST", `/api/breaking/${data.id}/hide`, {}, "writer"), withId(data.id))).status).toBe(403);
  });

  it("GET article-options lists breaking articles published in the language", async () => {
    const r = routes();
    const options = await r.options(read("/api/breaking/article-options?language=ar"), NO_CONTEXT);
    expect(options.status).toBe(200);
    expect((await body<{ articleId: string }[]>(options)).data.map((option) => option.articleId)).toEqual([BREAKING_BOTH, BREAKING_AR]);
    expect((await r.options(read("/api/breaking/article-options?language=fr"), NO_CONTEXT)).status).toBe(422);
    expect((await r.options(read("/api/breaking/article-options?language=ar", "writer"), NO_CONTEXT)).status).toBe(403);
  });

  it("GET /api/public/breaking works without a session, answers the banner or null, and sends the CDN cache header", async () => {
    const r = routes();
    const none = await r.publicBanner(new Request(`${SITE}/api/public/breaking?language=ar`));
    expect(none.status).toBe(200);
    expect(none.headers.get("Cache-Control")).toBe("public, s-maxage=15, stale-while-revalidate=45");
    expect((await body(none)).data).toBeNull();

    await r.show(write("POST", "/api/breaking", { language: "ar", articleId: BREAKING_AR }), NO_CONTEXT);
    const banner = await r.publicBanner(new Request(`${SITE}/api/public/breaking?language=ar`));
    expect((await body(banner)).data).toEqual({
      id: expect.any(String),
      headline: `Title ${BREAKING_AR}`,
      href: `/ar/articles/article-${BREAKING_AR}`,
      publishedAt: "2026-12-13T08:00:00.000Z",
      endsAt: hoursFromNow(6).toISOString(),
    });

    const invalid = await r.publicBanner(new Request(`${SITE}/api/public/breaking?language=de`));
    expect(invalid.status).toBe(422);
    expect((await body(invalid)).error?.fieldErrors).toHaveProperty("language");
  });
});
