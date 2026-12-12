/**
 * Kinds of public pages whose slug can change and redirect (URLs and slugs in the user stories). Static
 * pages (spec 08 §2.7) sit at the top level: `/{lang}/{slug}`.
 */
export type SlugKind = "articles" | "sections" | "tags" | "files" | "pages";
export type SiteLanguage = "ar" | "en";

export const SITE_LANGUAGES: readonly SiteLanguage[] = ["ar", "en"];

export function slugPath(kind: SlugKind, language: SiteLanguage, slug: string): string {
  return kind === "pages" ? `/${language}/${slug}` : `/${language}/${kind}/${slug}`;
}

/** Both languages share one slug, so every slug has two public paths. */
export function slugPaths(kind: SlugKind, slug: string): string[] {
  return SITE_LANGUAGES.map((language) => slugPath(kind, language, slug));
}
