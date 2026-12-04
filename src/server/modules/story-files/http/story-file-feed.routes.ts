import { buildRssFeed, RSS_HEADERS } from "@/server/platform/feeds/rss-feed";
import type { GetPublicStoryFile } from "../application/public.use-cases";

type Ctx = { params: Promise<{ language: string; slug: string }> };
export type FileArticles = (input: { language: "ar" | "en"; storyFileId: string; pageSize: number }) => Promise<{ title: string; slug: string; publishedAt: string; firstPoint?: string | null }[]>;

/**
 * /{language}/files/{slug}/feed.xml (spec 05 §5): the latest 50 articles published in the file, RSS 2.0.
 * An old slug redirects to the new feed; a file not shown in the language has no feed.
 */
export function createStoryFileFeedHandler(getUseCase: () => GetPublicStoryFile, articles: FileArticles, siteUrl: () => string, siteName: (language: "ar" | "en") => string) {
  return async function GET(_request: Request, context: Ctx): Promise<Response> {
    const { language, slug } = await context.params;
    if (language !== "ar" && language !== "en") return new Response("Not found", { status: 404 });
    const result = await getUseCase().execute({ slug, language });
    if (result.kind === "redirect") return Response.redirect(new URL(`${result.to}/feed.xml`, siteUrl()), 308);
    if (result.kind !== "live") return new Response("Not found", { status: 404 });
    const { file } = result;
    const items = await articles({ language, storyFileId: file.id, pageSize: 50 });
    const xml = buildRssFeed({
      title: `${file.name} · ${siteName(language)}`,
      link: new URL(`/${language}/files/${file.slug}`, siteUrl()).toString(),
      description: file.description ?? file.where,
      language,
      items: items.map((item) => ({ title: item.title, link: new URL(`/${language}/articles/${item.slug}`, siteUrl()).toString(), publishedAt: item.publishedAt, description: item.firstPoint })),
    });
    return new Response(xml, { headers: RSS_HEADERS });
  };
}
