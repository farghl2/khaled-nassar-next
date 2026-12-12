/** The sitemaps every language has (spec 08 §2.10): the general one and the Google News one. */
export const LANGUAGE_SITEMAPS = ["sitemap.xml", "news-sitemap.xml"] as const;

/** Absolute URLs of every sitemap, Arabic first: what /sitemap.xml lists and "Submit again" sends. */
export function sitemapUrls(siteUrl: string): string[] {
  return (["ar", "en"] as const).flatMap((language) => LANGUAGE_SITEMAPS.map((file) => new URL(`/${language}/${file}`, siteUrl).toString()));
}

const escapeXml = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** /sitemap.xml: a sitemap index pointing to each language's sitemaps. */
export function buildSitemapIndex(siteUrl: string): string {
  const entries = sitemapUrls(siteUrl).map((url) => `<sitemap><loc>${escapeXml(url)}</loc></sitemap>`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${entries.join("")}</sitemapindex>`;
}

/** A page of this module in a language's sitemap (home, files, opinion; About and static pages later). */
export type StaticSitemapEntry = { path: string; lastModified: Date | null };
