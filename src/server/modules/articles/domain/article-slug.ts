import { SLUG_MAX_LENGTH, isSlug } from "@/shared/vocabulary/slug";
import { SlugInvalidError } from "./article-errors";

/**
 * Article slugs (spec 03 §3.5, A-ART-07): English, shared by both languages, built on the shared
 * slug vocabulary. `normaliseTyped` is what the field does while the journalist types.
 */
export function normaliseTyped(input: string): string {
  return input
    .toLowerCase()
    .replace(/[\s_]+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-+/, "");
}

/** The slug as saved: typed normalisation plus trailing hyphens removed; must then be valid. */
export function toArticleSlug(input: string): string {
  const slug = normaliseTyped(input).replace(/-+$/, "");
  if (!isSlug(slug)) throw new SlugInvalidError();
  return slug;
}

/** `slug-2`, `slug-3`… the first one `isTaken` says is free, cut so the whole stays within 80 characters. */
export async function suggestAlternative(slug: string, isTaken: (candidate: string) => Promise<boolean>): Promise<string> {
  for (let n = 2; n < 1000; n += 1) {
    const suffix = `-${n}`;
    const base = slug.slice(0, SLUG_MAX_LENGTH - suffix.length).replace(/-+$/, "");
    const candidate = `${base}${suffix}`;
    if (!(await isTaken(candidate))) return candidate;
  }
  throw new SlugInvalidError();
}
