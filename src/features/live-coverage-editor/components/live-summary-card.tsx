"use client";

import Link from "next/link";
import { Pencil, Pin } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import type { LiveCoverageDto } from "@/shared/contracts/live.contract";
import { liveClock } from "../lib/live-time";

/** The pinned summary at the top of the live page, with "Last updated" and Edit (→ its form page, Rule 2). */
export function LiveSummaryCard({ coverage }: { coverage: LiveCoverageDto }) {
  const { t } = useTranslation();
  return (
    <section aria-labelledby="live-summary-title" className="flex flex-col gap-2 rounded-lg border border-border bg-muted/40 p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 id="live-summary-title" className="flex items-center gap-2 text-sm font-semibold">
          <Pin className="size-4" aria-hidden />
          {t("liveEditor.summary.title")}
        </h2>
        {coverage.status === "live" ? (
          <Button asChild variant="ghost" className="min-h-11">
            <Link href={`/dashboard/live/${coverage.id}/edit`}>
              <Pencil className="size-4" aria-hidden />
              {t("liveEditor.summary.edit")}
            </Link>
          </Button>
        ) : null}
      </div>
      <p lang={coverage.language} dir={coverage.language === "ar" ? "rtl" : "ltr"} className="whitespace-pre-line">
        {coverage.pinnedSummary}
      </p>
      <p className="text-xs text-muted-foreground">{t("live.lastUpdated", { time: liveClock(coverage.summaryUpdatedAt, coverage.language) })}</p>
    </section>
  );
}
