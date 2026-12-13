"use client";

import { CalendarClock, CheckCircle2, RotateCw, TriangleAlert } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import type { BriefDto } from "@/shared/contracts/brief.contract";
import { kuwaitClock } from "../lib/brief-items";
import type { BriefSaveState } from "../hooks/use-brief-autosave";

interface BriefStatusBannerProps {
  brief: BriefDto;
  saveState: BriefSaveState;
  restored: boolean;
  onReload: () => void;
}

/**
 * The line above the items (spec 06 §8.2 states): someone else saved (reload), kept on this device,
 * scheduled for a time, late (still not out 5 minutes after its time), or out for readers.
 */
export function BriefStatusBanner({ brief, saveState, restored, onReload }: BriefStatusBannerProps) {
  const { t } = useTranslation();
  if (saveState === "changed")
    return (
      <div role="alert" className="flex flex-wrap items-center gap-3 rounded-xl bg-destructive-soft px-4 py-3 text-sm text-destructive">
        <TriangleAlert className="size-4 shrink-0" aria-hidden />
        <p className="min-w-0 flex-1 font-semibold">{t("briefEditor.banner.changed")}</p>
        <Button type="button" variant="outline" className="min-h-11" onClick={onReload}>
          <RotateCw className="size-4" aria-hidden />
          {t("briefEditor.banner.reload")}
        </Button>
      </div>
    );

  const restoredLine = restored ? <p role="status" className="rounded-xl bg-muted px-4 py-3 text-sm text-muted-foreground">{t("briefEditor.banner.restored")}</p> : null;

  if (brief.isLate)
    return (
      <>
        {restoredLine}
        <p role="alert" className="flex items-start gap-2 rounded-xl bg-warning-soft px-4 py-3 text-sm font-semibold text-warning">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          {t("briefEditor.banner.late", { time: brief.scheduledAt ? kuwaitClock(brief.scheduledAt) : "" })}
        </p>
      </>
    );
  if (brief.effectiveStatus === "scheduled" && brief.scheduledAt)
    return (
      <>
        {restoredLine}
        <p role="status" className="flex items-start gap-2 rounded-xl bg-accent-soft px-4 py-3 text-sm font-semibold text-accent-strong">
          <CalendarClock className="mt-0.5 size-4 shrink-0" aria-hidden />
          {t("briefEditor.banner.scheduled", { time: kuwaitClock(brief.scheduledAt) })}
        </p>
      </>
    );
  if (brief.effectiveStatus === "published")
    return (
      <>
        {restoredLine}
        <p role="status" className="flex items-start gap-2 rounded-xl bg-success-soft px-4 py-3 text-sm font-semibold text-success">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden />
          {t("briefEditor.banner.published", { time: brief.publishedAt ? kuwaitClock(brief.publishedAt) : "" })}
        </p>
      </>
    );
  return restoredLine;
}
