"use client";

import type { ReactNode } from "react";
import { Archive, CheckCheck, ChevronLeft, ChevronRight, Inbox, RotateCw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import { Skeleton } from "@/shared/components/ui/skeleton";

/** Loading, error and empty states of an inbox list. */
export function ListState({ state, filtered, emptyText, onRetry, onClear }: { state: "loading" | "error" | "empty"; filtered: boolean; emptyText: string; onRetry: () => void; onClear: () => void }) {
  const { t } = useTranslation();
  if (state === "loading")
    return (
      <div className="flex flex-col gap-2" aria-busy="true">
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton key={index} className="h-20 w-full rounded-lg" />
        ))}
      </div>
    );
  if (state === "error")
    return (
      <div className="flex flex-col items-start gap-3 rounded-lg border border-border bg-card p-6">
        <p>{t("contactMessages.list.loadError")}</p>
        <Button variant="outline" className="min-h-11" onClick={onRetry}>
          <RotateCw className="size-4" aria-hidden />
          {t("contactMessages.retry")}
        </Button>
      </div>
    );
  return (
    <div className="flex flex-col items-center gap-4 rounded-lg border border-dashed border-border bg-card p-10 text-center">
      <Inbox className="size-10 text-muted-foreground" aria-hidden />
      <p className="max-w-sm text-muted-foreground">{filtered ? t("contactMessages.list.noResults") : emptyText}</p>
      {filtered ? (
        <Button variant="outline" className="min-h-11" onClick={onClear}>
          {t("contactMessages.list.clearFilters")}
        </Button>
      ) : null}
    </div>
  );
}

/** "Mark read" and "Archive" for the chosen rows; sticks above the bottom bar on phones. */
export function BulkBar({ count, busy, onRun }: { count: number; busy: boolean; onRun: (action: "read" | "archive") => void }): ReactNode {
  const { t } = useTranslation();
  if (count === 0) return null;
  return (
    <div className="sticky bottom-16 z-10 flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card p-3 shadow-sm md:static md:shadow-none" role="region" aria-label={t("contactMessages.list.bulkLabel")}>
      <span className="text-sm font-semibold">{t("contactMessages.list.selected", { count })}</span>
      <Button variant="outline" className="min-h-11" disabled={busy} onClick={() => onRun("read")}>
        <CheckCheck className="size-4" aria-hidden />
        {t("contactMessages.actions.markRead")}
      </Button>
      <Button variant="outline" className="min-h-11" disabled={busy} onClick={() => onRun("archive")}>
        <Archive className="size-4" aria-hidden />
        {t("contactMessages.actions.archive")}
      </Button>
    </div>
  );
}

export function Pagination({ page, pages, onPage }: { page: number; pages: number; onPage: (page: number) => void }) {
  const { t } = useTranslation();
  if (pages <= 1) return null;
  return (
    <nav className="flex items-center justify-center gap-3" aria-label={t("contactMessages.list.pagination")}>
      <Button variant="outline" size="icon" className="size-11" disabled={page === 1} onClick={() => onPage(page - 1)} aria-label={t("contactMessages.list.previous")}>
        <ChevronRight className="size-4 ltr:rotate-180" aria-hidden />
      </Button>
      <span className="text-sm">{t("contactMessages.list.pageOf", { page, pages })}</span>
      <Button variant="outline" size="icon" className="size-11" disabled={page >= pages} onClick={() => onPage(page + 1)} aria-label={t("contactMessages.list.next")}>
        <ChevronLeft className="size-4 ltr:rotate-180" aria-hidden />
      </Button>
    </nav>
  );
}
