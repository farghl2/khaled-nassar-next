"use client";

import Link from "next/link";
import { ChevronLeft, ChevronRight, Newspaper, Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { useArticleList, useArticleListFilters } from "../hooks/use-articles-list";
import { ArticleListRow } from "./article-list-row";
import { ArticlesFilterBar } from "./articles-filter-bar";

/** The articles list with its four states: loading, empty, no results, error (spec 03 §8). */
export function ArticlesListView({ canCreate }: { canCreate: boolean }) {
  const { t } = useTranslation();
  const { raw, filters, update, clear, hasActiveFilters } = useArticleListFilters();
  const { data, isPending, isError, refetch } = useArticleList(filters);
  const items = data?.items ?? [];
  const meta = data?.meta;
  const pages = meta ? Math.max(1, Math.ceil(meta.total / meta.pageSize)) : 1;

  return (
    <div className="flex flex-col gap-5">
      {meta && meta.waitingForReview > 0 ? (
        <button type="button" onClick={() => update({ status: "ready_for_review" })} className="min-h-11 rounded-lg bg-warning-soft px-4 text-start text-sm font-semibold text-warning">
          {t("articles.waitingForReview", { count: meta.waitingForReview })}
        </button>
      ) : null}
      <ArticlesFilterBar raw={raw} update={update} />
      {isPending ? (
        <ul className="flex flex-col gap-3" aria-busy="true">
          {Array.from({ length: 5 }, (_, index) => (
            <Skeleton key={index} className="h-20 w-full rounded-lg" />
          ))}
        </ul>
      ) : isError ? (
        <div className="flex flex-col items-center gap-3 rounded-lg border border-border bg-card p-8 text-center">
          <p>{t("articles.states.error")}</p>
          <Button type="button" onClick={() => void refetch()}>
            {t("articles.actions.retry")}
          </Button>
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-border bg-card p-10 text-center">
          <Newspaper className="size-8 text-muted-foreground" aria-hidden />
          <p className="font-semibold">{hasActiveFilters ? t("articles.states.noResults") : t("articles.states.empty")}</p>
          {hasActiveFilters ? (
            <Button type="button" variant="outline" onClick={clear}>
              {t("articles.actions.clearFilters")}
            </Button>
          ) : canCreate ? (
            <Button asChild>
              <Link href="/dashboard/articles/new">
                <Plus className="size-4" aria-hidden />
                {t("articles.actions.new")}
              </Link>
            </Button>
          ) : null}
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {items.map((item) => (
            <ArticleListRow key={item.id} item={item} />
          ))}
        </ul>
      )}
      {meta && pages > 1 ? (
        <nav className="flex items-center justify-center gap-3" aria-label={t("articles.pagination")}>
          <Button type="button" variant="outline" size="icon" className="size-11" disabled={meta.page <= 1} onClick={() => update({ page: meta.page - 1 })} aria-label={t("articles.previous")}>
            <ChevronRight className="size-4 ltr:rotate-180" aria-hidden />
          </Button>
          <span className="text-sm">{t("articles.pageOf", { page: meta.page, pages })}</span>
          <Button type="button" variant="outline" size="icon" className="size-11" disabled={meta.page >= pages} onClick={() => update({ page: meta.page + 1 })} aria-label={t("articles.next")}>
            <ChevronLeft className="size-4 ltr:rotate-180" aria-hidden />
          </Button>
        </nav>
      ) : null}
    </div>
  );
}
