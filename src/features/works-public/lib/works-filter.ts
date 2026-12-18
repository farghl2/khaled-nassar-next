import { isWorkKind, type WorkKind } from "@/shared/vocabulary/works";

export type WorksFilter = { kind?: WorkKind | undefined; bookLanguage?: "ar" | "en" | undefined };

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

/** `?kind=&language=` of the works page; anything unknown is ignored. */
export function worksFilterFrom(searchParams: Record<string, string | string[] | undefined>): WorksFilter {
  const kind = first(searchParams.kind);
  const bookLanguage = first(searchParams.language);
  return {
    ...(kind && isWorkKind(kind) ? { kind } : {}),
    ...(bookLanguage === "ar" || bookLanguage === "en" ? { bookLanguage } : {}),
  };
}

export function worksHref(language: "ar" | "en", filter: WorksFilter): string {
  const query = new URLSearchParams();
  if (filter.kind) query.set("kind", filter.kind);
  if (filter.bookLanguage) query.set("language", filter.bookLanguage);
  const search = query.toString();
  return `/${language}/works${search ? `?${search}` : ""}`;
}
