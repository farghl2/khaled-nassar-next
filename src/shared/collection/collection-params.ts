/**
 * Section, tag and opinion pages (spec 04 §8): "Load more" is a link to ?page=N that shows the first
 * 10 × N articles; the type filter is ?type=<group> (§2.9 A). Both need JavaScript; page 1 doesn't (ADR 015).
 * Type names follow the article_type enum (ERD Area 2); spec 03 owns the type labels.
 */
export const COLLECTION_PAGE_SIZE = 10;
export const MAX_COLLECTION_PAGE = 20;

export const TYPE_GROUPS = {
  news: ["news", "breaking"],
  views: ["opinion", "analysis"],
  indepth: ["report", "investigation", "explainer", "interview"],
} as const;

export type TypeGroup = "all" | keyof typeof TYPE_GROUPS;
export type CollectionArticleType = (typeof TYPE_GROUPS)[keyof typeof TYPE_GROUPS][number];

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export function collectionParams(search: Record<string, string | string[] | undefined>): { page: number; group: TypeGroup; isFiltered: boolean } {
  const page = Math.trunc(Number(first(search.page)));
  const raw = first(search.type) ?? "";
  const group: TypeGroup = raw in TYPE_GROUPS ? (raw as TypeGroup) : "all";
  return { page: Number.isFinite(page) && page > 0 ? Math.min(page, MAX_COLLECTION_PAGE) : 1, group, isFiltered: group !== "all" };
}

/** The article types a group stands for; undefined means every type. */
export function typesOf(group: TypeGroup): readonly CollectionArticleType[] | undefined {
  return group === "all" ? undefined : TYPE_GROUPS[group];
}
