"use client";

import Link from "next/link";
import { ChevronLeft, ChevronRight, Plus, RotateCw, Settings2, Sunrise } from "lucide-react";
import { useTranslation } from "react-i18next";
import { SegmentedControl } from "@/shared/components/common/segmented-control";
import { Button } from "@/shared/components/ui/button";
import { Skeleton } from "@/shared/components/ui/skeleton";
import type { BriefListItemDto } from "@/shared/contracts/brief.contract";
import { useBriefFilters, useBriefs, useOpenTodayBrief } from "../hooks/use-briefs";
import { kuwaitClock } from "../lib/brief-items";
import { kuwaitDay } from "../lib/brief-labels";
import type { BriefLanguage } from "../services/brief.service";
import { BriefStatusBadge } from "./brief-status-badge";

const LANGUAGES: readonly BriefLanguage[] = ["ar", "en"];

/**
 * /dashboard/brief (spec 06 §8.2): "Today's brief" in each language (opens it, or starts it), then every
 * brief newest first with language and status in the URL; loading, empty, no results and error states.
 */
export function BriefsView() {
  const { t, i18n } = useTranslation();
  const state = useBriefFilters();
  const { data, isPending, isError, refetch } = useBriefs(state.filters);
  const openToday = useOpenTodayBrief();
  const pages = data ? Math.max(1, Math.ceil(data.meta.total / data.meta.pageSize)) : 1;
  const languages = [
    { value: "", label: t("briefEditor.list.allLanguages") },
    { value: "ar", label: t("briefEditor.languages.ar") },
    { value: "en", label: t("briefEditor.languages.en") },
  ];
  const statuses = [
    { value: "", label: t("briefEditor.list.allStatuses") },
    { value: "draft", label: t("briefEditor.status.draft") },
    { value: "scheduled", label: t("briefEditor.status.scheduled") },
    { value: "published", label: t("briefEditor.status.published") },
  ];

  let body;
  if (isPending)
    body = (
      <div className="flex flex-col gap-2" aria-busy="true">
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton key={index} className="h-16 w-full rounded-lg" />
        ))}
      </div>
    );
  else if (isError)
    body = (
      <div className="flex flex-col items-start gap-3 rounded-lg border border-border bg-card p-6">
        <p>{t("briefEditor.list.loadError")}</p>
        <Button variant="outline" className="min-h-11" onClick={() => void refetch()}>
          <RotateCw className="size-4" aria-hidden />
          {t("briefEditor.retry")}
        </Button>
      </div>
    );
  else if (data.items.length === 0)
    body = (
      <div className="flex flex-col items-center gap-4 rounded-lg border border-dashed border-border bg-card p-10 text-center">
        <Sunrise className="size-10 text-muted-foreground" aria-hidden />
        <p className="max-w-sm text-muted-foreground">{state.filtered ? t("briefEditor.list.noResults") : t("briefEditor.list.empty")}</p>
        {state.filtered ? (
          <Button variant="outline" className="min-h-11" onClick={state.clear}>
            {t("briefEditor.list.clearFilters")}
          </Button>
        ) : null}
      </div>
    );
  else
    body = (
      <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
        {data.items.map((brief) => (
          <BriefRow key={brief.id} brief={brief} ui={i18n.language} />
        ))}
      </ul>
    );

  return (
    <div className="flex flex-col gap-4">
      <section className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4" aria-labelledby="brief-today-title">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="brief-today-title" className="font-bold">{t("briefEditor.list.today")}</h2>
          {/* The "Daily brief" settings need the same permission as this page. */}
          <Link href="/dashboard/settings/brief" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-primary hover:underline">
            <Settings2 className="size-4" aria-hidden />
            {t("briefEditor.list.settings")}
          </Link>
        </div>
        <div className="flex flex-wrap gap-2">
          {LANGUAGES.map((language) => (
            <Button key={language} type="button" className="min-h-11" variant={language === "ar" ? "default" : "outline"} disabled={openToday.isPending} onClick={() => openToday.mutate(language)}>
              <Plus className="size-4" aria-hidden />
              {t("briefEditor.list.openToday", { language: t(`briefEditor.languages.${language}`) })}
            </Button>
          ))}
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-2">
        <SegmentedControl label={t("briefEditor.list.language")} options={languages} value={state.raw.language} onChange={state.setLanguage} />
        <SegmentedControl label={t("briefEditor.list.status")} options={statuses} value={state.raw.status} onChange={state.setStatus} />
      </div>
      {body}
      {data && pages > 1 ? (
        <nav className="flex items-center justify-between gap-2" aria-label={t("briefEditor.list.page", { page: data.meta.page, pages })}>
          <Button variant="outline" className="min-h-11" disabled={data.meta.page <= 1} onClick={() => state.setPage(data.meta.page - 1)}>
            <ChevronRight className="size-4 ltr:rotate-180" aria-hidden />
            {t("briefEditor.list.previous")}
          </Button>
          <span className="text-sm text-muted-foreground">{t("briefEditor.list.page", { page: data.meta.page, pages })}</span>
          <Button variant="outline" className="min-h-11" disabled={data.meta.page >= pages} onClick={() => state.setPage(data.meta.page + 1)}>
            {t("briefEditor.list.next")}
            <ChevronLeft className="size-4 ltr:rotate-180" aria-hidden />
          </Button>
        </nav>
      ) : null}
    </div>
  );
}

/** One brief: its day and language, item count and time; the whole row opens it. Wraps on phones. */
function BriefRow({ brief, ui }: { brief: BriefListItemDto; ui: string }) {
  const { t } = useTranslation();
  const when = brief.effectiveStatus === "published" && brief.publishedAt ? t("briefEditor.list.publishedAt", { time: kuwaitClock(brief.publishedAt) }) : brief.scheduledAt ? t("briefEditor.list.scheduledAt", { time: kuwaitClock(brief.scheduledAt) }) : null;
  return (
    <li className="relative flex flex-wrap items-center gap-3 px-4 py-3 hover:bg-muted/50">
      <div className="min-w-0 flex-[1_1_12rem]">
        <Link href={`/dashboard/brief/${brief.id}`} className="inline-flex min-h-11 items-center font-semibold after:absolute after:inset-0 hover:underline">
          {kuwaitDay(brief.briefDate, ui)}
        </Link>
        <p className="text-xs text-muted-foreground">
          {t("briefEditor.list.items", { count: brief.itemCount })}
          {when ? ` · ${when}` : ""}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="rounded-full border border-border px-2 py-0.5 text-xs">{t(`briefEditor.languages.${brief.language}`)}</span>
        <BriefStatusBadge status={brief.effectiveStatus} late={brief.isLate} />
      </div>
    </li>
  );
}
