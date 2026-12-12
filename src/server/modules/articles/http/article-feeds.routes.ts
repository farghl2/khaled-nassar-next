import { buildRssFeed, escapeXml as escape, RSS_HEADERS, XML_HEADERS as XML } from "@/server/platform/feeds/rss-feed";
import type { PublishedArticleCard } from "@/shared/contracts/public-articles.contract";
import type { ListPublishedArticles } from "../application/list-published-articles.use-case";

const PAGE = 200;
const MAX_PAGES = 50;
const NEWS_WINDOW_MS = 48 * 60 * 60 * 1000;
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

/** More pages for a language's sitemap, from other modules (spec 05: story files). */
export type ExtraSitemapEntries = (language: "ar" | "en") => Promise<{ path: string; lastModified: Date | null }[]>;

/** /{language}/sitemap.xml: every published article in the language, then other modules' pages (T-SEO-01). */
export function createArticleSitemapHandler(getUseCase: () => ListPublishedArticles, siteUrl: () => string, extra?: ExtraSitemapEntries) {
  return async function GET(_request: Request, context: Ctx): Promise<Response> {
    const language = await languageOf(context);
    if (!language) return new Response("Not found", { status: 404 });
    const urls: string[] = [];
    for await (const card of published(getUseCase(), language)) {
      urls.push(`<url><loc>${escape(new URL(`/${language}/articles/${card.slug}`, siteUrl()).toString())}</loc><lastmod>${card.updatedAt ?? card.publishedAt}</lastmod></url>`);
    }
    for (const entry of extra ? await extra(language) : []) {
      const lastmod = entry.lastModified ? `<lastmod>${entry.lastModified.toISOString()}</lastmod>` : "";
      urls.push(`<url><loc>${escape(new URL(entry.path, siteUrl()).toString())}</loc>${lastmod}</url>`);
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

/** /{language}/feed.xml: the latest 50 articles as RSS (T-AI-04). Per story file: spec 05's feed route. */
export function createArticleFeedHandler(getUseCase: () => ListPublishedArticles, siteUrl: () => string, siteName: (language: "ar" | "en") => string) {
  return async function GET(_request: Request, context: Ctx): Promise<Response> {
    const language = await languageOf(context);
    if (!language) return new Response("Not found", { status: 404 });
    const { items } = await getUseCase().execute({ language, pageSize: 50 });
    const xml = buildRssFeed({
      title: siteName(language),
      link: new URL(`/${language}`, siteUrl()).toString(),
      description: siteName(language),
      language,
      items: items.map((card) => ({ title: card.title, link: new URL(`/${language}/articles/${card.slug}`, siteUrl()).toString(), publishedAt: card.publishedAt, description: card.firstPoint })),
    });
    return new Response(xml, { headers: RSS_HEADERS });
  };
}

/** /indexnow-key.txt (T-AI-05): search engines check the key before trusting a submission. */
export function createIndexNowKeyHandler(key: () => Promise<string | undefined> | string | undefined) {
  return async function GET(request: Request): Promise<Response> {
    // Reading the request first makes Next.js serve this at request time: prerendered at build,
    // it would need the database then (none in Docker or CI) and freeze whatever key was set.
    request.headers.get("accept");
    const value = await key();
    return value ? new Response(value, { headers: { "Content-Type": "text/plain; charset=utf-8" } }) : new Response("Not found", { status: 404 });
  };
}
