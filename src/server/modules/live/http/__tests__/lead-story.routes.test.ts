import { describe, expect, it } from "vitest";
import { UnauthenticatedError } from "@/server/platform/errors/application-errors";
import type { ActorResolver } from "@/server/platform/permissions/actor-resolver.port";
import { NEWER, OLDER, hoursFromNow, liveKit, navEditor, owner, writer } from "../../application/__tests__/live-test-kit";
import { createGetLeadStoryPinsHandler, createLeadStoryArticleOptionsHandler, createPinLeadStoryHandler, createRemoveLeadStoryPinHandler } from "../lead-story.routes";

const SITE = "http://localhost:3000";
const ACTORS = { owner, navEditor, writer };

function routes() {
  const k = liveKit();
  const resolver: ActorResolver = {
    async resolve(request: Request) {
      const name = request.headers.get("x-test-actor");
      if (name === "nobody") throw new UnauthenticatedError();
      return ACTORS[(name ?? "navEditor") as keyof typeof ACTORS];
    },
  };
  const r = () => resolver;
  return {
    k,
    list: createGetLeadStoryPinsHandler(() => k.getPins, r),
    pin: createPinLeadStoryHandler(() => k.pin, r),
    remove: createRemoveLeadStoryPinHandler(() => k.remove, r),
    options: createLeadStoryArticleOptionsHandler(() => k.search, r),
  };
}

const write = (method: string, path: string, body: unknown = {}, actor = "navEditor", origin = SITE) =>
  new Request(`${SITE}${path}`, { method, headers: { Origin: origin, "Content-Type": "application/json", "x-test-actor": actor }, body: JSON.stringify(body) });
const read = (path: string, actor = "navEditor") => new Request(`${SITE}${path}`, { headers: { "x-test-actor": actor } });
const language = (value: string) => ({ params: Promise.resolve({ language: value }) });
const body = async <T = Record<string, unknown>>(response: Response) =>
  (await response.json()) as { data: T; error?: { code: string; fieldErrors?: Record<string, string[]> } };
const NO_CONTEXT = undefined as unknown;
const PATH = "/api/settings/lead-stories";

describe("lead story routes (spec 06 §5)", () => {
  it("PUT pins (200), refuses bad input (422), an unpublished article (422), a bad duration (422), no permission (403), no session (401) and another site (403)", async () => {
    const r = routes();
    const until = hoursFromNow(6).toISOString();

    const pinned = await r.pin(write("PUT", `${PATH}/ar`, { articleId: OLDER, pinnedUntil: until }), language("ar"));
    expect(pinned.status).toBe(200);
    expect(pinned.headers.get("Cache-Control")).toBe("no-store");
    expect((await body(pinned)).data).toMatchObject({ language: "ar", articleId: OLDER, pinnedUntil: until, inEffect: true, article: { articleId: OLDER } });

    const invalid = await r.pin(write("PUT", `${PATH}/ar`, { articleId: "not-a-uuid" }), language("ar"));
    expect(invalid.status).toBe(422);
    expect((await body(invalid)).error?.fieldErrors).toHaveProperty("articleId");
    expect((await r.pin(write("PUT", `${PATH}/fr`, { articleId: OLDER, pinnedUntil: null }), language("fr"))).status).toBe(422);

    const notPublished = await r.pin(write("PUT", `${PATH}/en`, { articleId: NEWER, pinnedUntil: null }), language("en"));
    expect(notPublished.status).toBe(422);
    expect((await body(notPublished)).error).toMatchObject({ code: "LEAD_STORY_TARGET_INVALID", fieldErrors: { articleId: ["not_published"] } });

    const tooLong = await r.pin(write("PUT", `${PATH}/ar`, { articleId: OLDER, pinnedUntil: hoursFromNow(8 * 24).toISOString() }), language("ar"));
    expect(tooLong.status).toBe(422);
    expect((await body(tooLong)).error).toMatchObject({ code: "LEAD_STORY_DURATION_INVALID", fieldErrors: { pinnedUntil: ["out_of_range"] } });

    expect((await r.pin(write("PUT", `${PATH}/ar`, { articleId: OLDER, pinnedUntil: null }, "writer"), language("ar"))).status).toBe(403);
    expect((await r.pin(write("PUT", `${PATH}/ar`, { articleId: OLDER, pinnedUntil: null }, "nobody"), language("ar"))).status).toBe(401);
    const otherSite = await r.pin(write("PUT", `${PATH}/ar`, { articleId: OLDER, pinnedUntil: null }, "navEditor", "https://evil.test"), language("ar"));
    expect(otherSite.status).toBe(403);
    expect((await body(otherSite)).error?.code).toBe("BAD_ORIGIN");
  });

  it("GET lists the pins with inEffect and the article card, for siteNav only", async () => {
    const r = routes();
    await r.pin(write("PUT", `${PATH}/ar`, { articleId: OLDER, pinnedUntil: null }), language("ar"));

    const listed = await r.list(read(PATH), NO_CONTEXT);
    expect(listed.status).toBe(200);
    expect((await body(listed)).data).toEqual([
      { language: "ar", articleId: OLDER, pinnedUntil: null, inEffect: true, article: { articleId: OLDER, slug: `article-${OLDER}`, title: `Title ${OLDER}`, publishedAt: "2026-12-12T08:00:00.000Z" } },
    ]);
    expect((await r.list(read(PATH, "writer"), NO_CONTEXT)).status).toBe(403);
    expect((await r.list(read(PATH, "nobody"), NO_CONTEXT)).status).toBe(401);
  });

  it("DELETE removes the pin (204), also when nothing is pinned; refuses a bad language (422), no permission (403) and another site (403)", async () => {
    const r = routes();
    await r.pin(write("PUT", `${PATH}/ar`, { articleId: OLDER, pinnedUntil: null }), language("ar"));

    const removed = await r.remove(write("DELETE", `${PATH}/ar`), language("ar"));
    expect(removed.status).toBe(204);
    expect(await r.k.pins.current("ar")).toBeNull();
    expect((await r.remove(write("DELETE", `${PATH}/ar`), language("ar"))).status).toBe(204);

    expect((await r.remove(write("DELETE", `${PATH}/xx`), language("xx"))).status).toBe(422);
    expect((await r.remove(write("DELETE", `${PATH}/ar`, {}, "writer"), language("ar"))).status).toBe(403);
    expect((await r.remove(write("DELETE", `${PATH}/ar`, {}, "navEditor", "https://evil.test"), language("ar"))).status).toBe(403);
  });

  it("GET article-options searches published articles in the language, or answers one article by id", async () => {
    const r = routes();

    const all = await r.options(read(`${PATH}/article-options?language=ar`), NO_CONTEXT);
    expect(all.status).toBe(200);
    expect((await body<{ articleId: string }[]>(all)).data.map((option) => option.articleId)).toEqual([NEWER, OLDER]);

    const one = await r.options(read(`${PATH}/article-options?language=ar&articleId=${OLDER}`), NO_CONTEXT);
    expect((await body<{ articleId: string }[]>(one)).data.map((option) => option.articleId)).toEqual([OLDER]);

    const invalid = await r.options(read(`${PATH}/article-options?language=fr`), NO_CONTEXT);
    expect(invalid.status).toBe(422);
    expect((await body(invalid)).error?.fieldErrors).toHaveProperty("language");
    expect((await r.options(read(`${PATH}/article-options?language=ar`, "writer"), NO_CONTEXT)).status).toBe(403);
  });
});
