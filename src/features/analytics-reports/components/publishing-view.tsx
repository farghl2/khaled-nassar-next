"use client";

import { useTranslation } from "react-i18next";
import { ChartCard } from "@/shared/components/charts/chart-card";
import { DataTable } from "@/shared/components/charts/data-table";
import { StackedBarsChart } from "@/shared/components/charts/series-charts";
import { useAnalyticsFormat } from "../hooks/use-analytics-format";
import { useReportQuery } from "../hooks/use-report-query";
import { useReport } from "../hooks/use-reports";
import { analyticsService } from "../services/analytics.service";
import { BriefSection } from "./brief-section";

/** /dashboard/analytics/publishing (A-STATS-14, A-STATS-09): what was published, then how the briefs did. */
export function PublishingView({ canExport }: { canExport: boolean }) {
  const { t } = useTranslation();
  const f = useAnalyticsFormat();
  const { query, ready } = useReportQuery();
  const { data: report, isPending } = useReport("publishing", query, ready);
  const data = report?.data;
  const types = [...new Set((data?.perBucket ?? []).map((row) => row.type))];
  const buckets = [...new Set((data?.perBucket ?? []).map((row) => row.bucket))];
  const stacked = buckets.map((bucket) => ({ bucket: f.bucket(bucket), ...Object.fromEntries(types.map((type) => [type, (data?.perBucket ?? []).filter((row) => row.bucket === bucket && row.type === type).reduce((sum, row) => sum + row.count, 0)])) }));
  const config = Object.fromEntries(types.map((type, index) => [type, { label: type, color: `var(--chart-${(index % 5) + 1})` }]));
  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-3">
        {(data?.briefDays ?? []).map((row) => (
          <Fact key={row.language} label={t("analytics.publishing.briefDays", { language: t(`analytics.languages.${row.language}`) })} value={t("analytics.publishing.daysOf", { published: row.published, days: row.days })} />
        ))}
        <Fact label={t("analytics.publishing.translationTime")} value={data?.translationHours === null || data?.translationHours === undefined ? "—" : t("analytics.publishing.hours", { hours: data.translationHours })} />
      </div>
      <ChartCard
        id="published-by-type"
        title={t("analytics.publishing.byType")}
        sources={["platform"]}
        loading={isPending}
        empty={!stacked.length}
        csvHref={canExport ? analyticsService.csvHref("publishing", query) : null}
        chart={<StackedBarsChart rows={stacked} config={config} xKey="bucket" />}
        table={<DataTable caption={t("analytics.publishing.byType")} rows={data?.perBucket ?? []} rowKey={(row) => `${row.bucket}-${row.type}-${row.language}`} columns={[{ key: "bucket", label: t("analytics.table.date"), cell: (row) => f.bucket(row.bucket) }, { key: "type", label: t("analytics.table.type"), cell: (row) => row.type }, { key: "language", label: t("analytics.table.language"), cell: (row) => t(`analytics.languages.${row.language}`) }, { key: "count", label: t("analytics.table.articles"), numeric: true, cell: (row) => f.count(row.count) }]} />}
      />
      <ChartCard
        id="corrections"
        title={t("analytics.publishing.corrections")}
        sources={["platform"]}
        loading={isPending}
        empty={!data?.corrections.length}
        table={<DataTable caption={t("analytics.publishing.corrections")} rows={data?.corrections ?? []} rowKey={(row) => row.month} columns={[{ key: "month", label: t("analytics.table.month"), cell: (row) => <span dir="ltr">{row.month}</span> }, { key: "count", label: t("analytics.table.count"), numeric: true, cell: (row) => f.count(row.count) }]} />}
      />
      <BriefSection canExport={canExport} />
    </div>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <p className="text-xs font-semibold text-muted-foreground">{label}</p>
      <p className="text-xl font-bold tabular-nums">{value}</p>
    </div>
  );
}
