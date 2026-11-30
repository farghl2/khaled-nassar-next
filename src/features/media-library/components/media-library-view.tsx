"use client";

import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { useMediaList, useMediaUrlFilters } from "../hooks/use-media-list";
import type { MediaKind, MediaStatus } from "../types/media.types";
import { MediaGrid } from "./media-grid";

const KINDS: readonly MediaKind[] = ["image", "audio", "document"];
const STATUSES: readonly MediaStatus[] = ["ready", "processing", "failed"];

export function MediaLibraryView({ canUpload = true }: { canUpload?: boolean }) {
  const { t } = useTranslation();
  const {
    filters,
    rawSearch,
    kind,
    status,
    page,
    hasActiveFilters,
    setKind,
    setStatus,
    setSearch,
    setPage,
    clearFilters,
  } = useMediaUrlFilters();

  const { data, isPending, isError, refetch } = useMediaList(filters);
  const items = data?.items ?? [];
  const meta = data?.meta;
  const totalPages = meta ? Math.max(1, Math.ceil(meta.total / meta.pageSize)) : 1;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4">
        <div className="relative">
          <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            type="search"
            value={rawSearch}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("media.filters.searchPlaceholder")}
            aria-label={t("media.filters.searchPlaceholder")}
            className="ps-9"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" size="sm" variant={!kind ? "default" : "outline"} onClick={() => setKind(undefined)}>
            {t("media.filters.allKinds")}
          </Button>
          {KINDS.map((k) => (
            <Button key={k} type="button" size="sm" variant={kind === k ? "default" : "outline"} onClick={() => setKind(k)}>
              {t(`media.kinds.${k}`)}
            </Button>
          ))}
          <span className="mx-1 hidden h-4 w-px bg-border sm:inline-block" aria-hidden />
          <Button type="button" size="sm" variant={!status ? "secondary" : "ghost"} onClick={() => setStatus(undefined)}>
            {t("media.filters.allStatuses")}
          </Button>
          {STATUSES.map((s) => (
            <Button key={s} type="button" size="sm" variant={status === s ? "secondary" : "ghost"} onClick={() => setStatus(s)}>
              {t(`media.statuses.${s}`)}
            </Button>
          ))}
        </div>
      </div>

      <MediaGrid
        items={items}
        isLoading={isPending}
        isError={isError}
        hasActiveFilters={hasActiveFilters}
        canUpload={canUpload}
        onRetry={() => void refetch()}
        onClearFilters={clearFilters}
      />

      {meta && totalPages > 1 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
          <p className="text-sm text-muted-foreground">
            {t("media.pagination.summary", { page, totalPages, total: meta.total })}
          </p>
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
              <ChevronRight className="size-4 ltr:rotate-180" aria-hidden />
              {t("media.actions.previousPage")}
            </Button>
            <Button type="button" variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>
              {t("media.actions.nextPage")}
              <ChevronLeft className="size-4 ltr:rotate-180" aria-hidden />
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
