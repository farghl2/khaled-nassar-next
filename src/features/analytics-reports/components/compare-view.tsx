"use client";

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { SegmentedControl } from "@/shared/components/common/segmented-control";
import { useAnalyticsFormat } from "../hooks/use-analytics-format";
import { useReportQuery } from "../hooks/use-report-query";
import { useReport } from "../hooks/use-reports";
import { analyticsService } from "../services/analytics.service";
import { ConnectionNotice } from "./connection-notice";
import { RankedCard } from "./ranked-card";

type Row = { key: string; label: string; views: number; articles: number };

/** /dashboard/analytics/compare (A-STATS-08): sections, types and story files, in total or per article. */
export function CompareView({ canExport }: { canExport: boolean }) {
  const { t } = useTranslation();
  const f = useAnalyticsFormat();
  const { query, ready } = useReportQuery();
  const { data: report, isPending } = useReport("compare", query, ready);
  const [per, setPer] = useState<"total" | "perArticle">("total");
  const data = report?.data;
  const value = (row: Row) => (per === "total" ? row.views : row.articles > 0 ? Math.round(row.views / row.articles) : 0);
  const rows = (items: readonly Row[] | undefined) => [...(items ?? [])].map((row) => ({ name: `${row.label} · ${t("analytics.compareReport.articles", { number: f.count(row.articles) })}`, label: row.key, value: value(row) })).sort((a, b) => b.value - a.value);
  const valueLabel = per === "total" ? t("analytics.kpi.views") : t("analytics.compareReport.perArticle");
  return (
    <div className="flex flex-col gap-4">
      <ConnectionNotice sources={report?.sources} />
      <SegmentedControl label={t("analytics.compareReport.measure")} options={[{ value: "total", label: t("analytics.compareReport.total") }, { value: "perArticle", label: t("analytics.compareReport.perArticle") }]} value={per} onChange={setPer} className="w-fit" />
      <div className="grid gap-4 lg:grid-cols-3">
        <RankedCard id="sections" title={t("analytics.compareReport.sections")} rows={rows(data?.sections)} nameLabel={t("analytics.table.section")} valueLabel={valueLabel} loading={isPending} sources={["ga4", "platform"]} asOf={report?.sources[0]?.asOf ?? null} csvHref={canExport ? analyticsService.csvHref("compare", query) : null} />
        <RankedCard id="types" title={t("analytics.compareReport.types")} rows={rows(data?.types)} nameLabel={t("analytics.table.type")} valueLabel={valueLabel} loading={isPending} sources={["ga4", "platform"]} />
        <RankedCard id="story-files" title={t("analytics.compareReport.storyFiles")} rows={rows(data?.storyFiles)} nameLabel={t("analytics.table.storyFile")} valueLabel={valueLabel} loading={isPending} sources={["ga4", "platform"]} />
      </div>
    </div>
  );
}
