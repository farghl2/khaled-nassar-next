import Link from "next/link";
import { Search } from "lucide-react";
import type { Language } from "@/shared/config/languages";
import { createI18n } from "@/shared/i18n/create-i18n";
import { ARTICLE_TYPES } from "@/shared/vocabulary/article-types";
import { SEARCH_PERIOD_OPTIONS, searchHref, type SearchPageQuery } from "../lib/search-params";
import type { SearchSectionOption } from "../types";

/** The prototype's `.chip`: a pill, filled in the brand colour only when chosen; 44 px tall for thumbs. */
const chip = "inline-flex min-h-11 shrink-0 items-center rounded-full border px-4 text-sm font-semibold whitespace-nowrap transition-colors";
const chipOff = "border-border bg-card text-foreground hover:bg-muted";
const chipOn = "border-primary bg-primary text-primary-foreground";

type ChipOption = { value: string; label: string };

/** One filter as a row of link chips; each keeps the term and the other filters, back to page 1. */
function ChipRow({ label, options, current, hrefFor }: { label: string; options: ChipOption[]; current: string; hrefFor: (value: string) => string }) {
  return (
    <nav aria-label={label} className="flex flex-col gap-1.5">
      <span className="text-xs font-semibold text-muted-foreground">{label}</span>
      {/* Phones scroll the row sideways instead of stacking many lines of chips. */}
      <ul className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 sm:flex-wrap sm:overflow-visible">
        {options.map((option) => {
          const on = option.value === current;
          return (
            <li key={option.value || "all"}>
              <Link href={hrefFor(option.value)} aria-current={on ? "true" : undefined} className={`${chip} ${on ? chipOn : chipOff}`} scroll={false}>
                {option.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/**
 * The search box and filters (spec 09 §8, §2.14 A), as the prototype: a box with a search button, and the
 * filters as chips. The box is a plain GET form to `/{lang}/search` and the chips are links, so both work
 * without JavaScript; chosen filters ride along as hidden fields when a new term is sent.
 */
export function SearchForm({ language, query, sections }: { language: Language; query: SearchPageQuery; sections: readonly SearchSectionOption[] }) {
  const { t } = createI18n(language);
  const withFilter = (patch: Partial<SearchPageQuery>) => searchHref(language, { ...query, ...patch }, 1);
  return (
    <div className="flex flex-col gap-4">
      <form role="search" action={`/${language}/search`} method="get" className="flex gap-2">
        <label htmlFor="search-q" className="sr-only">
          {t("search.title")}
        </label>
        <input
          id="search-q"
          name="q"
          type="search"
          defaultValue={query.q}
          placeholder={t("search.placeholder")}
          maxLength={100}
          autoComplete="off"
          enterKeyHint="search"
          autoFocus={!query.q}
          className="min-h-12 min-w-0 flex-1 rounded-xl border border-input bg-card px-4 text-base shadow-xs focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        />
        {query.section ? <input type="hidden" name="section" value={query.section} /> : null}
        {query.type ? <input type="hidden" name="type" value={query.type} /> : null}
        {query.period !== "any" ? <input type="hidden" name="period" value={query.period} /> : null}
        <button type="submit" className="inline-flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground hover:bg-primary/90">
          <Search className="size-5" aria-hidden />
          <span className="sr-only">{t("search.submit")}</span>
        </button>
      </form>
      {query.q ? (
        <div className="flex flex-col gap-3">
          {sections.length > 0 ? (
            <ChipRow
              label={t("search.filters.section")}
              current={query.section}
              options={[{ value: "", label: t("search.filters.allSections") }, ...sections.map((section) => ({ value: section.id, label: section.name }))]}
              hrefFor={(section) => withFilter({ section })}
            />
          ) : null}
          <ChipRow
            label={t("search.filters.type")}
            current={query.type}
            options={[{ value: "", label: t("search.filters.allTypes") }, ...ARTICLE_TYPES.map((type) => ({ value: type, label: t(`collection.types.${type}`) }))]}
            hrefFor={(type) => withFilter({ type })}
          />
          <ChipRow
            label={t("search.filters.period")}
            current={query.period}
            options={SEARCH_PERIOD_OPTIONS.map((period) => ({ value: period, label: t(`search.periods.${period}`) }))}
            hrefFor={(period) => withFilter({ period: period as SearchPageQuery["period"] })}
          />
        </div>
      ) : null}
    </div>
  );
}
