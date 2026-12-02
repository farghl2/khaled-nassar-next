"use client";

import Link from "next/link";
import { ChevronLeft, ChevronRight, Plus, RotateCw, Tags } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import { useTagFilters, useTags } from "../hooks/use-tags";
import { TagFilters } from "./tag-filters";
import { TagsSkeleton } from "./tags-skeleton";
import { TagsTable } from "./tags-table";

/** Filter bar, list and paging with loading, empty, no-results and error states (spec 04 §8). */
export function TagsView({ showMerge = false }: { showMerge?: boolean }) {
  const { t } = useTranslation();
  const state = useTagFilters();
  const { data, isPending, isError, refetch } = useTags(state.filters);
  const filtered = Boolean(state.filters.q || state.filters.kind);
  const pages = data ? Math.max(1, Math.ceil(data.meta.total / data.meta.pageSize)) : 1;

  let body;
  if (isPending) body = <TagsSkeleton />;
  else if (isError)
    body = (
      <div className="flex flex-col items-start gap-3 rounded-lg border border-border bg-card p-6">
        <p>{t("taxonomy.loadError")}</p>
        <Button variant="outline" className="min-h-11" onClick={() => void refetch()}>
          <RotateCw className="size-4" aria-hidden />
          {t("taxonomy.retry")}
        </Button>
      </div>
    );
  else if (data.items.length === 0)
    body = (
      <div className="flex flex-col items-center gap-4 rounded-lg border border-dashed border-border bg-card p-10 text-center">
        <Tags className="size-10 text-muted-foreground" aria-hidden />
        <p className="max-w-sm text-muted-foreground">{filtered ? t("taxonomy.tags.noResults") : t("taxonomy.tags.empty")}</p>
        {filtered ? (
          <Button variant="outline" className="min-h-11" onClick={state.clear}>{t("taxonomy.tags.clearFilters")}</Button>
        ) : (
          <Button asChild className="min-h-11">
            <Link href="/dashboard/tags/new">
              <Plus className="size-4" aria-hidden />
              {t("taxonomy.tags.new")}
            </Link>
          </Button>
        )}
      </div>
    );
  else body = <TagsTable tags={data.items} showMerge={showMerge} />;

  return (
    <div className="flex flex-col gap-4">
      <TagFilters state={state} />
      {body}
      {data && pages > 1 ? (
        <nav className="flex items-center justify-between gap-2" aria-label={t("taxonomy.tags.pagination.page", { page: data.meta.page, pages })}>
          <Button variant="outline" className="min-h-11" disabled={data.meta.page <= 1} onClick={() => state.setPage(data.meta.page - 1)}>
            <ChevronRight className="size-4 ltr:rotate-180" aria-hidden />
            {t("taxonomy.tags.pagination.previous")}
          </Button>
          <span className="text-sm text-muted-foreground">{t("taxonomy.tags.pagination.page", { page: data.meta.page, pages })}</span>
          <Button variant="outline" className="min-h-11" disabled={data.meta.page >= pages} onClick={() => state.setPage(data.meta.page + 1)}>
            {t("taxonomy.tags.pagination.next")}
            <ChevronLeft className="size-4 ltr:rotate-180" aria-hidden />
          </Button>
        </nav>
      ) : null}
    </div>
  );
}
