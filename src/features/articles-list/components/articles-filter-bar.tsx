"use client";

import { Search } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { STATUS_FILTERS, type useArticleListFilters } from "../hooks/use-articles-list";

type FiltersState = ReturnType<typeof useArticleListFilters>;

/** Search, status segments, language chips and "Missing translation" (A-ART-10, prototype wording). */
export function ArticlesFilterBar({ raw, update }: Pick<FiltersState, "raw" | "update">) {
  const { t } = useTranslation();
  const chip = (active: boolean) => (active ? "default" : "outline");
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4">
      <div className="relative">
        <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input
          type="search"
          value={raw.q}
          onChange={(event) => update({ q: event.target.value })}
          placeholder={t("articles.filters.search")}
          aria-label={t("articles.filters.search")}
          className="min-h-11 ps-9"
        />
      </div>
      <div className="flex flex-wrap gap-2" role="group" aria-label={t("articles.filters.status")}>
        <Button type="button" size="sm" className="min-h-11 sm:min-h-8" variant={chip(!raw.status)} onClick={() => update({ status: "" })}>
          {t("articles.filters.all")}
        </Button>
        {STATUS_FILTERS.map((status) => (
          <Button key={status} type="button" size="sm" className="min-h-11 sm:min-h-8" variant={chip(raw.status === status)} onClick={() => update({ status })}>
            {t(`articles.statuses.${status}`)}
          </Button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        {(["ar", "en"] as const).map((language) => (
          <Button
            key={language}
            type="button"
            size="sm"
            className="min-h-11 sm:min-h-8"
            variant={raw.language === language ? "secondary" : "ghost"}
            onClick={() => update({ language: raw.language === language ? "" : language })}
          >
            {t(`articles.languages.${language}`)}
          </Button>
        ))}
        <Button
          type="button"
          size="sm"
          className="min-h-11 sm:min-h-8"
          variant={raw.missing ? "secondary" : "ghost"}
          aria-pressed={raw.missing}
          onClick={() => update({ missing: !raw.missing })}
        >
          {t("articles.filters.missingTranslation")}
        </Button>
      </div>
    </div>
  );
}
