import "server-only";
import { loadArticles } from "@/server/composition/public-collections";
import { COLLECTION_PAGE_SIZE, TYPE_GROUPS, typesOf, type TypeGroup } from "@/shared/collection/collection-params";
import type { Language } from "@/shared/config/languages";

export type Scope = { sectionId?: string; tagId?: string; types?: readonly string[] };

/** Articles for page N (the first 10 × N, spec 04 §8) and which type groups have any articles here. */
export async function loadCollection(language: Language, scope: Scope, page: number, group: TypeGroup) {
  const types = typesOf(group) ?? scope.types;
  const list = await loadArticles({ ...scope, ...(types ? { types } : {}), language, page: 1, pageSize: COLLECTION_PAGE_SIZE * page });
  const groups = (Object.keys(TYPE_GROUPS) as (keyof typeof TYPE_GROUPS)[]);
  const totals = await Promise.all(groups.map((name) => loadArticles({ ...scope, types: TYPE_GROUPS[name], language, page: 1, pageSize: 1 })));
  const available = groups.filter((_, index) => (totals[index]?.meta.total ?? 0) > 0);
  return { articles: list.items, total: list.meta.total, available };
}

/** Whether the same page has published articles in the other language (hreflang and the language switch, §2.10). */
export async function hasArticlesIn(language: Language, scope: Scope): Promise<boolean> {
  const result = await loadArticles({ ...scope, language, page: 1, pageSize: 1 });
  return result.meta.total > 0;
}

export const otherLanguage = (language: Language): Language => (language === "ar" ? "en" : "ar");
