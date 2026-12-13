/**
 * Slugs aren't known at build time, so `[slug]` routes return this one placeholder from
 * `generateStaticParams`. Cache Components needs at least one value to check the route, and a route with
 * `generateStaticParams` renders each real slug once, in full, and caches the complete HTML (readable
 * without JavaScript, real 404s). The placeholder matches nothing and renders the not-found page.
 */
export const BUILD_PLACEHOLDER_SLUG = "build-placeholder";

export function placeholderSlugParams(): { slug: string }[] {
  return [{ slug: BUILD_PLACEHOLDER_SLUG }];
}

/** The same placeholder for `[date]` routes (the dated brief page, spec 06 §8.3). */
export function placeholderDateParams(): { date: string }[] {
  return [{ date: BUILD_PLACEHOLDER_SLUG }];
}

/**
 * The public layout returns this instead of `ar` and `en` (spec 08 §2.22): with no real language known
 * at build time, no public page is prerendered with data, so builds read no database and every page
 * (home, /files, /opinion included) renders in full on its first visit. `proxy.ts` never lets the
 * placeholder through: a path without a language is redirected to /ar first.
 */
export function placeholderLanguageParams(): { language: string }[] {
  return [{ language: BUILD_PLACEHOLDER_SLUG }];
}

/** True for the build placeholder: pages answer not found before any database read, so builds need no database. */
export const isBuildPlaceholder = (slug: string) => slug === BUILD_PLACEHOLDER_SLUG;
