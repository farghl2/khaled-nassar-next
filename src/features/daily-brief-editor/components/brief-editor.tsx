"use client";

import Link from "next/link";
import { RotateCw, Save } from "lucide-react";
import { useTranslation } from "react-i18next";
import { PageHeader } from "@/shared/components/common/page-header";
import { Button } from "@/shared/components/ui/button";
import { Skeleton } from "@/shared/components/ui/skeleton";
import type { BriefDto } from "@/shared/contracts/brief.contract";
import { apiErrorOf } from "@/shared/lib/api-error";
import { useBriefAutosave } from "../hooks/use-brief-autosave";
import { useBriefEditorActions } from "../hooks/use-brief-editor-actions";
import { useBrief, useBriefChecklistQuestions, useBriefUsualTime } from "../hooks/use-briefs";
import { readiness } from "../lib/brief-items";
import { briefDayLabel } from "../lib/brief-labels";
import { BriefDistributionCard } from "./brief-distribution-card";
import { BriefItemList } from "./brief-item-list";
import { BriefPublishingCard } from "./brief-publishing-card";
import { BriefSaveStateLabel } from "./brief-save-state";
import { BriefStatusBadge } from "./brief-status-badge";
import { BriefStatusBanner } from "./brief-status-banner";

const BACK = "/dashboard/brief";

/** /dashboard/brief/[id] (spec 06 §8.2): loading, not found and error states, then the editor. */
export function BriefEditorScreen({ id }: { id: string }) {
  const { t } = useTranslation();
  const { data: brief, isPending, isError, error, refetch } = useBrief(id);
  // Loaded with the page so the checklist opens at once, even on a weak signal (F-J08).
  useBriefChecklistQuestions();

  if (isPending)
    return (
      <div className="flex flex-col gap-3" aria-busy="true">
        <PageHeader title={t("briefEditor.title")} back={{ href: BACK, label: t("briefEditor.backToList") }} />
        {Array.from({ length: 3 }, (_, index) => (
          <Skeleton key={index} className="h-48 w-full rounded-xl" />
        ))}
      </div>
    );
  if (isError) {
    const missing = apiErrorOf(error).code === "BRIEF_NOT_FOUND";
    return (
      <div className="flex flex-col gap-4">
        <PageHeader title={t("briefEditor.title")} back={{ href: BACK, label: t("briefEditor.backToList") }} />
        <div className="flex flex-col items-start gap-3 rounded-xl border border-border bg-card p-6">
          <p>{missing ? t("briefEditor.notFound") : t("briefEditor.loadError")}</p>
          {missing ? (
            <Button asChild variant="outline" className="min-h-11">
              <Link href={BACK}>{t("briefEditor.backToList")}</Link>
            </Button>
          ) : (
            <Button variant="outline" className="min-h-11" onClick={() => void refetch()}>
              <RotateCw className="size-4" aria-hidden />
              {t("briefEditor.retry")}
            </Button>
          )}
        </div>
      </div>
    );
  }
  return <BriefEditor key={brief.id} brief={brief} />;
}

function BriefEditor({ brief }: { brief: BriefDto }) {
  const { t, i18n } = useTranslation();
  const autosave = useBriefAutosave(brief);
  const actions = useBriefEditorActions(brief, autosave);
  const { data: usualTime = "07:00" } = useBriefUsualTime();
  const { enough } = readiness(autosave.items);
  const title = briefDayLabel(brief.briefDate, brief.language, i18n.language);
  const waiting = autosave.state === "pending" || autosave.state === "offline" || autosave.state === "failed";

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title={title} back={{ href: BACK, label: t("briefEditor.backToList") }} />
      <div className="flex flex-wrap items-center gap-2">
        <BriefStatusBadge status={brief.effectiveStatus} late={brief.isLate} />
        <span className="rounded-full border border-border px-2 py-0.5 text-xs">{t(`briefEditor.languages.${brief.language}`)}</span>
      </div>
      <BriefStatusBanner brief={brief} saveState={autosave.state} restored={autosave.restored} onReload={() => void autosave.reload()} />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <BriefItemList items={autosave.items} language={brief.language} disabled={autosave.state === "changed" || actions.busy} onChange={autosave.setItems} />
        <aside className="flex flex-col gap-4 lg:sticky lg:top-20">
          <BriefPublishingCard key={`${brief.status}-${brief.scheduledAt ?? ""}-${usualTime}`} brief={brief} usualTime={usualTime} enough={enough} actions={actions} />
          {brief.effectiveStatus === "published" && brief.distribution ? <BriefDistributionCard distribution={brief.distribution} /> : null}
        </aside>
      </div>

      {/* Always in view: on phones a bar above the bottom navigation, on desktop under the header. */}
      <div data-action-bar className="fixed inset-x-0 bottom-(--dashboard-bottom-bar) z-20 flex items-center justify-between gap-3 border-t border-border bg-card p-3 lg:static lg:order-first lg:rounded-xl lg:border">
        <BriefSaveStateLabel state={autosave.state} failure={autosave.failure} />
        {waiting ? (
          <Button type="button" variant="outline" size="sm" className="min-h-11" onClick={() => void autosave.flush()}>
            <Save className="size-4" aria-hidden />
            {t("briefEditor.save.now")}
          </Button>
        ) : null}
      </div>
    </div>
  );
}
