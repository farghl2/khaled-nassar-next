/** RSS 2.0 for the site's feeds (T-AI-04): the language feed and each story file's feed (spec 05). */

export type RssItem = { title: string; link: string; publishedAt: string | Date; description?: string | null };
export type RssChannel = { title: string; link: string; description: string; language: "ar" | "en"; items: readonly RssItem[] };

export const XML_HEADERS = { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=300, s-maxage=300" };
export const RSS_HEADERS = { ...XML_HEADERS, "Content-Type": "application/rss+xml; charset=utf-8" };

export const escapeXml = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function buildRssFeed(channel: RssChannel): string {
  const items = channel.items.map((item) => {
    const link = escapeXml(item.link);
    const description = item.description ? `<description>${escapeXml(item.description)}</description>` : "";
    return `<item><title>${escapeXml(item.title)}</title><link>${link}</link><guid isPermaLink="true">${link}</guid><pubDate>${new Date(item.publishedAt).toUTCString()}</pubDate>${description}</item>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel><title>${escapeXml(channel.title)}</title><link>${escapeXml(channel.link)}</link><description>${escapeXml(channel.description)}</description><language>${channel.language === "ar" ? "ar-KW" : "en-US"}</language>${items.join("")}</channel></rss>`;
}
