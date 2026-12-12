import { describe, expect, it } from "vitest";
import type { ActorResolver } from "@/server/platform/permissions/actor-resolver.port";
import { actorFor } from "../../application/__tests__/fakes/fake-ports";
import type { ListPublishedArticles } from "../../application/list-published-articles.use-case";
import type { QuickPublish } from "../../application/quick-publish.use-case";
import type { RenderShareCard } from "../../application/render-share-card.use-case";
import { createQuickPublishHandler, createShareCardHandler } from "../article-distribution.routes";
import { createArticleFeedHandler, createArticleSitemapHandler, createIndexNowKeyHandler, createNewsSitemapHandler } from "../article-feeds.routes";

const SITE = "https://example.com";
const card = (slug: string, publishedAt: string) => ({
  articleId: "00000000-0000-7000-8000-000000000001",
  slug,
  language: "ar" as const,
  type: "news" as const,
  title: `عنوان <${slug}> & co`,
  subheadline: null,
  firstPoint: "أول",
  featuredImage: null,
  sectionId: "00000000-0000-7000-8000-000000000002",
  tagIds: [],
  publishedAt,
  updatedAt: null,
  readingMinutes: 1,
  isSponsored: false,
  sponsorName: null,
});
const list = (cards: ReturnType<typeof card>[]) => () => ({ execute: async ({ page = 1 }: { page?: number }) => ({ items: page === 1 ? cards : [], meta: { page, pageSize: 200, total: cards.length } }) }) as unknown as ListPublishedArticles;
const ctx = (language: string) => ({ params: Promise.resolve({ language }) });

describe("feeds, cards and quick publish routes (spec 03 slice 7)", () => {
  const cards = [card("new", "2026-12-03T07:00:00.000Z"), card("old", "2026-11-20T07:00:00.000Z")];

  it("article sitemap lists every published article, escaped; 404 for another language segment", async () => {
    const handler = createArticleSitemapHandler(list(cards), () => SITE);
    const xml = await (await handler(new Request(`${SITE}/ar/sitemap.xml`), ctx("ar"))).text();
    expect(xml).toContain("<loc>https://example.com/ar/articles/new</loc><lastmod>2026-12-03T07:00:00.000Z</lastmod>");
    expect(xml).toContain("/ar/articles/old");
    expect((await handler(new Request(SITE), ctx("fr"))).status).toBe(404);
  });

  it("news sitemap keeps the last 48 hours only", async () => {
    const xml = await (await createNewsSitemapHandler(list(cards), () => SITE, () => "آخر الأخبار", () => new Date("2026-12-03T08:00:00Z"))(new Request(SITE), ctx("ar"))).text();
    expect(xml).toContain("/ar/articles/new");
    expect(xml).not.toContain("/ar/articles/old");
    expect(xml).toContain("<news:title>عنوان &lt;new&gt; &amp; co</news:title>");
  });

  it("RSS lists the latest articles with escaped titles", async () => {
    const response = await createArticleFeedHandler(list(cards), () => SITE, () => "Latest News")(new Request(SITE), ctx("en"));
    expect(response.headers.get("Content-Type")).toContain("application/rss+xml");
    expect(await response.text()).toContain("<title>عنوان &lt;old&gt; &amp; co</title>");
    expect((await createArticleFeedHandler(list(cards), () => SITE, () => "x")(new Request(SITE), ctx("xx"))).status).toBe(404);
  });

  it("IndexNow key file answers the key, or 404 without one", async () => {
    const request = new Request(`${SITE}/indexnow-key.txt`);
    expect(await (await createIndexNowKeyHandler(() => "abc12345")(request)).text()).toBe("abc12345");
    expect((await createIndexNowKeyHandler(() => undefined)(request)).status).toBe(404);
  });

  it("share card: PNG with cache headers; 404 for unknown sizes or unpublished articles", async () => {
    const render = (result: { png: Buffer; revisionId: string } | null) => () => ({ execute: async () => result }) as unknown as RenderShareCard;
    const ok = await createShareCardHandler(render({ png: Buffer.from("png"), revisionId: "r" }))(new Request(SITE), { params: Promise.resolve({ language: "ar", slug: "x", size: "portrait" }) });
    expect(ok.headers.get("Content-Type")).toBe("image/png");
    expect(ok.headers.get("Cache-Control")).toContain("s-maxage");
    expect((await createShareCardHandler(render(null))(new Request(SITE), { params: Promise.resolve({ language: "ar", slug: "x", size: "portrait" }) })).status).toBe(404);
    expect((await createShareCardHandler(render(null))(new Request(SITE), { params: Promise.resolve({ language: "ar", slug: "x", size: "huge" }) })).status).toBe(404);
  });

  it("quick publish: 201 when created, 200 when retried, 422 for bad input", async () => {
    const actors: ActorResolver = { resolve: async () => actorFor("owner") };
    let created = true;
    const useCase = () => ({ execute: async () => ({ view: { id: "a" }, created }) }) as unknown as QuickPublish;
    const handler = createQuickPublishHandler(useCase, () => actors);
    const body = { clientId: "00000000-0000-7000-8000-000000000009", language: "ar", headline: "عاجل", sectionId: "00000000-0000-7000-8000-000000000002", slug: "x", checklist: [] };
    const post = (value: unknown) => new Request(`${SITE}/api/articles/quick`, { method: "POST", headers: { Origin: SITE, "content-type": "application/json" }, body: JSON.stringify(value) });
    expect((await handler(post(body))).status).toBe(201);
    created = false;
    expect((await handler(post(body))).status).toBe(200);
    expect((await handler(post({ ...body, clientId: "nope" }))).status).toBe(422);
  });
});
