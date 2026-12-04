/**
 * Shared vocabulary: URL slugs. Every slug on the site is English (user stories, "URLs and slugs"):
 * lowercase Latin letters, digits and single hyphens. Used by the forms (suggestion, live check)
 * and by every server module that stores a slug (articles, sections, tags, story files, pages).
 */
export const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;
export const SLUG_MIN_LENGTH = 2;
export const SLUG_MAX_LENGTH = 80;

export function isSlug(value: string): boolean {
  return value.length >= SLUG_MIN_LENGTH && value.length <= SLUG_MAX_LENGTH && SLUG_PATTERN.test(value);
}

/**
 * A slug suggested from an English name: accents removed, anything else becomes a hyphen,
 * cut at the maximum length on a word boundary. Arabic is never transliterated, so an
 * Arabic-only name gives "" and the form asks for the slug.
 */
export function suggestSlug(name: string): string {
  const words = name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);

  let slug = "";
  for (const word of words) {
    const next = slug ? `${slug}-${word}` : word;
    if (next.length > SLUG_MAX_LENGTH) break;
    slug = next;
  }
  return slug;
}
