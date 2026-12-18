import type { Language } from "@/shared/config/languages";
import { createI18n } from "@/shared/i18n/create-i18n";
import { ARTICLE_TYPES } from "@/shared/vocabulary/article-types";
import { SEARCH_PERIOD_OPTIONS, type SearchPageQuery } from "../lib/search-params";
import type { SearchSectionOption } from "../types";

const control = "min-h-11 rounded-lg border border-input bg-background px-3 text-base";

/**
 * The search box and filters (spec 09 §8, §2.14 A): one plain GET form to `/{lang}/search`, so it works
 * without JavaScript. Section, type and period are selects in the same form, kept in the URL.
 */
export function SearchForm({ language, query, sections }: { language: Language; query: SearchPageQuery; sections: readonly SearchSectionOption[] }) {
  const { t } = createI18n(language);
  return (
    <form role="search" action={`/${language}/search`} method="get" className="flex flex-col gap-3">
      <div className="flex gap-2">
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
          className={`${control} min-w-0 flex-1`}
        />
        <button type="submit" className="min-h-11 shrink-0 rounded-lg bg-primary px-5 font-semibold text-primary-foreground">
          {t("search.submit")}
        </button>
      </div>
      <fieldset className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <legend className="sr-only">{t("search.filters.label")}</legend>
        <label className="flex flex-col gap-1 text-sm font-semibold">
          {t("search.filters.section")}
          <select name="section" defaultValue={query.section} className={control}>
            <option value="">{t("search.filters.allSections")}</option>
            {sections.map((section) => (
              <option key={section.id} value={section.id}>
                {section.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold">
          {t("search.filters.type")}
          <select name="type" defaultValue={query.type} className={control}>
            <option value="">{t("search.filters.allTypes")}</option>
            {ARTICLE_TYPES.map((type) => (
              <option key={type} value={type}>
                {t(`collection.types.${type}`)}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold">
          {t("search.filters.period")}
          <select name="period" defaultValue={query.period} className={control}>
            {SEARCH_PERIOD_OPTIONS.map((period) => (
              <option key={period} value={period}>
                {t(`search.periods.${period}`)}
              </option>
            ))}
          </select>
        </label>
      </fieldset>
    </form>
  );
}
