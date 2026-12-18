import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { SearchForm, searchHref, SearchLoadMore, searchPageQuery, SearchResults, type SearchPageQuery, type SearchSectionOption } from "@/features/site-search";
import { loadPublicSections } from "@/server/composition/public-collections";
import { runSearch } from "@/server/composition/search-page";
import { QueryView } from "@/shared/collection/query-view";
import { isLanguage, type Language } from "@/shared/config/languages";
import { createI18n } from "@/shared/i18n/create-i18n";
import { READER_EVENT_ON_SHOW_ATTRIBUTE, readerEventAttribute, searchEventTerm } from "@/shared/lib/reader-events";

type Props = { params: Promise<{ language: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

/** Results per "page" (the server shows 10 × page). */
const PAGE_SIZE = 10;

/**
 * /{lang}/search (R-SEARCH-01, spec 09 §8): the box and filters are a plain GET form in the cached HTML;
 * the results for `?q=` stream in as a query view (ADR 015, §2.14 A). Result pages are `noindex`.
 */
export async function SearchPage({ params, searchParams }: Props) {
  const { language } = await params;
  // The build placeholder isn't a language: it answers not found before any read (ADR 015).
  if (!isLanguage(language)) notFound();
  const { t } = createI18n(language);
  const sections: SearchSectionOption[] = (await loadPublicSections(language))
    .filter((section) => section.hasArticles)
    .map((section) => ({ id: section.id, name: (language === "ar" ? section.nameAr : section.nameEn) || section.nameAr }));
  return (
    <main id="content" className="site-read flex flex-col gap-6 py-8">
      <h1 className="font-display text-3xl font-bold">{t("search.title")}</h1>
      <QueryView searchParams={searchParams} parse={searchPageQuery}>
        {(query) => (
          <>
            <SearchForm language={language} query={query} sections={sections} />
            {query.q ? <SearchOutcomeView language={language} query={query} /> : <p className="text-muted-foreground">{t("search.hint")}</p>}
          </>
        )}
      </QueryView>
    </main>
  );
}

async function SearchOutcomeView({ language, query }: { language: Language; query: SearchPageQuery }) {
  // Request time only, never a prerender (ADR 015): the search reads the clock (rate limit, period, log).
  await connection();
  const { t } = createI18n(language);
  const outcome = await runSearch({
    q: query.q,
    language,
    ...(query.section ? { sectionId: query.section } : {}),
    ...(query.type ? { type: query.type } : {}),
    period: query.period,
    page: query.page,
    headers: await headers(),
  });
  if (outcome.kind === "too_short") return <p role="status">{t("search.tooShort")}</p>;
  if (outcome.kind === "rate_limited") return <p role="alert">{t("search.rateLimited")}</p>;
  if (outcome.kind === "error")
    return (
      <div role="alert" className="flex flex-col items-start gap-3 rounded-lg border border-border bg-card p-4">
        <p>{t("search.error")}</p>
        <Link href={searchHref(language, query, query.page)} className="inline-flex min-h-11 items-center rounded-lg border px-4 font-semibold hover:bg-muted">
          {t("search.retry")}
        </Link>
      </div>
    );

  const { result, suggestions } = outcome;
  return (
    <>
      {/* site_search (T-GA-02): once, for the first page of results. */}
      {query.page === 1 ? <span hidden {...{ [READER_EVENT_ON_SHOW_ATTRIBUTE]: readerEventAttribute({ name: "site_search", params: { term: searchEventTerm(result.term), results_count: result.total } }) }} /> : null}
      <SearchOutcomeBody language={language} query={query} found={outcome} />
    </>
  );
}

type SearchFound = Extract<Awaited<ReturnType<typeof runSearch>>, { kind: "results" }>;

function SearchOutcomeBody({ language, query, found }: { language: Language; query: SearchPageQuery; found: SearchFound }) {
  const { t } = createI18n(language);
  const { result, suggestions } = found;
  if (result.total > 0)
    return (
      <section aria-labelledby="search-count" className="flex flex-col gap-4">
        <p id="search-count" role="status" className="text-sm font-semibold text-muted-foreground">
          {t("search.count", { count: result.total })}
        </p>
        <SearchResults language={language} hits={result.items} />
        {result.hasMore ? <SearchLoadMore href={`${searchHref(language, query, result.page + 1)}#result-${result.page * PAGE_SIZE + 1}`} label={t("search.loadMore")} /> : null}
      </section>
    );
  if (result.closeMatches.length > 0)
    return (
      <section aria-labelledby="search-close" className="flex flex-col gap-3">
        <h2 id="search-close" className="font-semibold">
          {t("search.closeMatches")}
        </h2>
        <SearchResults language={language} hits={result.closeMatches} />
      </section>
    );
  return (
    <section className="flex flex-col gap-3 rounded-lg border border-dashed border-border bg-card p-6">
      <p role="status" className="font-semibold">
        {t("search.nothing")}
      </p>
      {suggestions.length > 0 ? (
        <>
          <p className="text-muted-foreground">{t("search.tryFiles")}</p>
          <ul className="flex flex-wrap gap-2">
            {suggestions.map((file) => (
              <li key={file.path}>
                <Link href={file.path} className="inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-semibold hover:bg-muted">
                  {file.name}
                </Link>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </section>
  );
}

/** No `searchParams` here: request-time metadata would be streamed into the body (see About). Result pages are never indexed. */
export async function generateSearchMetadata({ params }: Pick<Props, "params">): Promise<Metadata> {
  const { language } = await params;
  if (!isLanguage(language)) return {};
  const { t } = createI18n(language);
  return { title: t("search.title"), robots: { index: false, follow: true }, alternates: { canonical: `/${language}/search` } };
}
