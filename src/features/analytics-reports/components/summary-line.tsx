"use client";

import { Sparkles } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { OverviewReportDto } from "@/shared/contracts/analytics.contract";
import { formatPercent } from "@/shared/lib/format-number";

type Summary = NonNullable<NonNullable<OverviewReportDto["data"]>["summary"]>;

/** A-STATS-01's one sentence, built from rules (no AI): what moved most and the source that moved it. */
export function SummaryLine({ summary }: { summary: Summary }) {
  const { t, i18n } = useTranslation();
  let text: string;
  if (summary.kind === "flat") text = t("analytics.summary.flat");
  else {
    const values = { metric: t(`analytics.summary.metric.${summary.metric}`), change: formatPercent(Math.abs(summary.change), i18n.language) };
    text = summary.topGroup ? t(`analytics.summary.${summary.kind}From`, { ...values, source: t(`analytics.groups.${summary.topGroup}`) }) : t(`analytics.summary.${summary.kind}`, values);
  }
  return (
    <p className="flex items-start gap-2 rounded-xl border border-primary/30 bg-primary-soft p-3 text-sm font-semibold">
      <Sparkles className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
      {text}
    </p>
  );
}
