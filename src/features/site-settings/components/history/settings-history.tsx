"use client";

import { useState } from "react";
import { ChevronDown, History, RotateCcw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { FilterChip } from "@/shared/components/common/segmented-control";
import { Button } from "@/shared/components/ui/button";
import { Skeleton } from "@/shared/components/ui/skeleton";
import type { SettingsHistoryEntryDto } from "@/shared/contracts/site-settings.contract";
import { useSettingsGroups, useSettingsHistory } from "../../hooks/use-site-settings";
import { PageHistoryDetail } from "../pages/page-history-detail";
import { formatWhen } from "../../lib/history-values";
import { HistoryEntryDetail } from "./history-entry-detail";

const PAGE_SIZE = 30;
// Settings screens keep 44 px targets on every screen size, so the chips skip their smaller desktop height.
const TAP_SIZE = "sm:min-h-11";

/** The change history of every settings save, with restore (A-SITE-08, spec 08 §8.1). */
export function SettingsHistory({ canEditPages = false }: { canEditPages?: boolean }) {
  const { t } = useTranslation();
  const [key, setKey] = useState<string | undefined>(undefined);
  const [page, setPage] = useState(1);
  const groups = useSettingsGroups();
  const history = useSettingsHistory({ page, pageSize: PAGE_SIZE, ...(key ? { key } : {}) });
  const choose = (next: string | undefined) => {
    setKey(next);
    setPage(1);
  };

  return (
    <div className="flex w-full flex-col gap-4">
      {(groups.data?.length ?? 0) + (canEditPages ? 1 : 0) > 1 ? (
        <div role="group" aria-label={t("settings.history.filter")} className="flex flex-wrap gap-2">
          <FilterChip className={TAP_SIZE} pressed={key === undefined} onClick={() => choose(undefined)}>
            {t("settings.history.all")}
          </FilterChip>
          {groups.data?.map((group) => (
            <FilterChip key={group.key} pressed={key === group.key} onClick={() => choose(group.key)}>
              {t(`settings.groups.${group.key as "identity"}.title`)}
            </FilterChip>
          ))}
          {canEditPages ? (
            <FilterChip className={TAP_SIZE} pressed={key === "pages"} onClick={() => choose("pages")}>
              {t("settings.groups.pages.title")}
            </FilterChip>
          ) : null}
        </div>
      ) : null}

      {history.isPending ? (
        <div className="flex flex-col gap-2" aria-busy="true">
          <Skeleton className="h-16 rounded-lg" />
          <Skeleton className="h-16 rounded-lg" />
          <Skeleton className="h-16 rounded-lg" />
        </div>
      ) : history.isError ? (
        <div className="flex flex-col items-start gap-3 rounded-lg border border-border bg-card p-6">
          <p>{t("settings.history.loadError")}</p>
          <Button type="button" variant="outline" className="min-h-11" onClick={() => void history.refetch()}>
            {t("settings.retry")}
          </Button>
        </div>
      ) : history.data.items.length === 0 ? (
        <p className="flex items-center gap-2 rounded-lg border border-dashed border-border p-6 text-muted-foreground">
          <History className="size-4 shrink-0" aria-hidden />
          {t("settings.history.empty")}
        </p>
      ) : (
        <>
          <ul className="flex flex-col gap-2">
            {history.data.items.map((entry) => (
              <HistoryRow key={entry.id} entry={entry} />
            ))}
          </ul>
          {history.data.meta.total > PAGE_SIZE ? (
            <div className="flex items-center justify-between gap-3">
              <Button type="button" variant="outline" className="min-h-11" disabled={page === 1} onClick={() => setPage(page - 1)}>
                {t("settings.history.newer")}
              </Button>
              <span className="text-sm text-muted-foreground tabular-nums">{t("settings.history.page", { page, pages: Math.ceil(history.data.meta.total / PAGE_SIZE) })}</span>
              <Button type="button" variant="outline" className="min-h-11" disabled={page * PAGE_SIZE >= history.data.meta.total} onClick={() => setPage(page + 1)}>
                {t("settings.history.older")}
              </Button>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}

function HistoryRow({ entry }: { entry: SettingsHistoryEntryDto }) {
  const { t, i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  const language = i18n.language === "en" ? "en" : "ar";
  const detailId = `history-${entry.id}`;
  return (
    <li className="rounded-lg border border-border bg-card">
      <button type="button" aria-expanded={open} aria-controls={detailId} onClick={() => setOpen(!open)} className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-start outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2 font-semibold">
            {entry.label}
            {entry.restoredFromId ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs font-semibold text-muted-foreground">
                <RotateCcw className="size-3" aria-hidden />
                {t("settings.history.restoreBadge")}
              </span>
            ) : null}
          </span>
          <span className="block text-sm text-muted-foreground">
            {t(`settings.groups.${entry.settingKey as "identity"}.title`)} · {entry.changedBy.name} · {formatWhen(entry.createdAt, language)}
          </span>
        </span>
        <ChevronDown className={`size-4 shrink-0 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {open ? (
        <div id={detailId} className="border-t border-border p-4">
          {entry.page ? <PageHistoryDetail entry={entry.page} /> : <HistoryEntryDetail id={entry.id} />}
        </div>
      ) : null}
    </li>
  );
}
