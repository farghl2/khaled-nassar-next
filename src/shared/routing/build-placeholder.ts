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
