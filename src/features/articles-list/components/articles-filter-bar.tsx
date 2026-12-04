"use client";

import { Search } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { ReactNode } from "react";
import { FilterChip, SegmentedControl } from "@/shared/components/common/segmented-control";
import { Input } from "@/shared/components/ui/input";
import { STATUS_FILTERS, type useArticleListFilters } from "../hooks/use-articles-list";

type FiltersState = ReturnType<typeof useArticleListFilters>;

/** Spec 05's story-file filter, passed in by the page (features never import each other, ADR 011). */
export type RenderStoryFileFilter = (props: { value: string; onChange: (storyFileId: string) => void }) => ReactNode;

/** The prototype's toolbar: search, status segments, language chips, story file and "Missing translation" (A-ART-10). */
export function ArticlesFilterBar({ raw, update, renderStoryFileFilter }: Pick<FiltersState, "raw" | "update"> & { renderStoryFileFilter?: RenderStoryFileFilter }) {
  const { t } = useTranslation();
  const statuses = [{ value: "", label: t("articles.filters.all") }, ...STATUS_FILTERS.map((status) => ({ value: status, label: t(`articles.statuses.${status}`) }))];
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative min-w-0 flex-[1_1_16rem]">
        <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input
          type="search"
          value={raw.q}
          onChange={(event) => update({ q: event.target.value })}
          placeholder={t("articles.filters.search")}
          aria-label={t("articles.filters.search")}
          className="min-h-11 bg-card ps-9"
        />
      </div>
      <SegmentedControl label={t("articles.filters.status")} options={statuses} value={raw.status} onChange={(status) => update({ status })} />
      {(["ar", "en"] as const).map((language) => (
        <FilterChip key={language} pressed={raw.language === language} onClick={() => update({ language: raw.language === language ? "" : language })}>
          {t(`articles.languages.${language}`)}
        </FilterChip>
      ))}
      {renderStoryFileFilter?.({ value: raw.file, onChange: (file) => update({ file }) })}
      <FilterChip pressed={raw.missing} onClick={() => update({ missing: !raw.missing })}>
        {t("articles.filters.missingTranslation")}
      </FilterChip>
    </div>
  );
}
