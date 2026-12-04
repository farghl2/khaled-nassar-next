import type { PublishedArticleCard } from "@/shared/contracts/public-articles.contract";
import type { ListPublishedArticles } from "../application/list-published-articles.use-case";

const PAGE = 200;
const MAX_PAGES = 50;
const NEWS_WINDOW_MS = 48 * 60 * 60 * 1000;
const XML = { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=300, s-maxage=300" };
const escape = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
type Ctx = { params: Promise<{ language: string }> };

async function* published(list: ListPublishedArticles, language: "ar" | "en"): AsyncGenerator<PublishedArticleCard> {
  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const { items } = await list.execute({ language, page, pageSize: PAGE });
    yield* items;
    if (items.length < PAGE) return;
  }
}

const languageOf = async (context: Ctx) => {
  const { language } = await context.params;
  return language === "ar" || language === "en" ? language : null;
};

/** /{language}/sitemap.xml: every published article in the language (T-SEO-01). */
export function createArticleSitemapHandler(getUseCase: () => ListPublishedArticles, siteUrl: () => string) {
  return async function GET(_request: Request, context: Ctx): Promise<Response> {
    const language = await languageOf(context);
    if (!language) return new Response("Not found", { status: 404 });
    const urls: string[] = [];
    for await (const card of published(getUseCase(), language)) {
      urls.push(`<url><loc>${escape(new URL(`/${language}/articles/${card.slug}`, siteUrl()).toString())}</loc><lastmod>${card.updatedAt ?? card.publishedAt}</lastmod></url>`);
    }
    return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.join("")}</urlset>`, { headers: XML });
  };
}

/** /{language}/news-sitemap.xml: articles first published in the last 48 hours (Google News, T-SEO-01). */
export function createNewsSitemapHandler(getUseCase: () => ListPublishedArticles, siteUrl: () => string, siteName: (language: "ar" | "en") => string, now: () => Date = () => new Date()) {
  return async function GET(_request: Request, context: Ctx): Promise<Response> {
    const language = await languageOf(context);
    if (!language) return new Response("Not found", { status: 404 });
    const since = now().getTime() - NEWS_WINDOW_MS;
    const urls: string[] = [];
    for await (const card of published(getUseCase(), language)) {
      if (new Date(card.publishedAt).getTime() < since) break;
      const loc = escape(new URL(`/${language}/articles/${card.slug}`, siteUrl()).toString());
      urls.push(`<url><loc>${loc}</loc><news:news><news:publication><news:name>${escape(siteName(language))}</news:name><news:language>${language}</news:language></news:publication><news:publication_date>${card.publishedAt}</news:publication_date><news:title>${escape(card.title)}</news:title></news:news></url>`);
    }
    return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">${urls.join("")}</urlset>`, { headers: XML });
  };
}

/** /{language}/feed.xml: the latest 50 articles as RSS (T-AI-04). Per section: spec 04; per story file: spec 05. */
export function createArticleFeedHandler(getUseCase: () => ListPublishedArticles, siteUrl: () => string, siteName: (language: "ar" | "en") => string) {
  return async function GET(_request: Request, context: Ctx): Promise<Response> {
    const language = await languageOf(context);
    if (!language) return new Response("Not found", { status: 404 });
    const { items } = await getUseCase().execute({ language, pageSize: 50 });
    const home = new URL(`/${language}`, siteUrl()).toString();
    const entries = items.map((card) => {
      const link = escape(new URL(`/${language}/articles/${card.slug}`, siteUrl()).toString());
      return `<item><title>${escape(card.title)}</title><link>${link}</link><guid isPermaLink="true">${link}</guid><pubDate>${new Date(card.publishedAt).toUTCString()}</pubDate>${card.firstPoint ? `<description>${escape(card.firstPoint)}</description>` : ""}</item>`;
    });
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel><title>${escape(siteName(language))}</title><link>${escape(home)}</link><description>${escape(siteName(language))}</description><language>${language === "ar" ? "ar-KW" : "en-US"}</language>${entries.join("")}</channel></rss>`;
    return new Response(xml, { headers: { ...XML, "Content-Type": "application/rss+xml; charset=utf-8" } });
  };
}

/** /indexnow-key.txt (T-AI-05): search engines check the key before trusting a submission. */
export function createIndexNowKeyHandler(key: () => string | undefined) {
  return function GET(request: Request): Response {
    // Reading the request first makes Next.js serve this at request time: prerendered at build,
    // it would need the settings then (none in Docker or CI) and freeze whatever key was set.
    request.headers.get("accept");
    const value = key();
    return value ? new Response(value, { headers: { "Content-Type": "text/plain; charset=utf-8" } }) : new Response("Not found", { status: 404 });
  };
}
