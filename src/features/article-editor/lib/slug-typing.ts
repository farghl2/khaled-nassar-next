/** What the slug field does while typing (A-ART-07): lowercase Latin, digits and hyphens; spaces become hyphens. */
export function normaliseTypedSlug(input: string): string {
  return input
    .toLowerCase()
    .replace(/[\s_]+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-+/, "")
    .slice(0, 80);
}
