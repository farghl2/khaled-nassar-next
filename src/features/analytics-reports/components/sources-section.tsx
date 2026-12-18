"use client";

import { useTranslation } from "react-i18next";
import { ChartCard } from "@/shared/components/charts/chart-card";
import { DataTable } from "@/shared/components/charts/data-table";
import { RankedBarsChart, StackedBarsChart } from "@/shared/components/charts/series-charts";
import { SOURCE_GROUPS } from "@/shared/vocabulary/analytics";
import { useAnalyticsFormat } from "../hooks/use-analytics-format";
import { useReportQuery } from "../hooks/use-report-query";
import { useReport } from "../hooks/use-reports";
import { analyticsService } from "../services/analytics.service";

/** A-STATS-03: source groups (§2.5), the same over time, WhatsApp campaigns and the sites that link here. */
export function SourcesSection({ canExport }: { canExport: boolean }) {
  const { t } = useTranslation();
  const f = useAnalyticsFormat();
  const { query, ready } = useReportQuery();
  const { data: report, isPending } = useReport("sources", query, ready);
  const data = report?.data;
  const groups = SOURCE_GROUPS.filter((group) => data?.overTime.some((row) => row.group === group));
  const buckets = [...new Set((data?.overTime ?? []).map((row) => row.bucket))];
  const stacked = buckets.map((bucket) => ({ bucket: f.bucket(bucket), ...Object.fromEntries(groups.map((group) => [group, data?.overTime.find((row) => row.bucket === bucket && row.group === group)?.users ?? 0])) }));
  const config = Object.fromEntries(groups.map((group, index) => [group, { label: f.group(group), color: `var(--chart-${(index % 5) + 1})` }]));
  const asOf = report?.sources[0]?.asOf ?? null;
  return (
    <>
      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard
          id="source-groups"
          title={t("analytics.sourcesReport.groups")}
          sources={["ga4"]}
          asOf={asOf}
          loading={isPending}
          empty={!data?.groups.length}
          csvHref={canExport ? analyticsService.csvHref("sources", query) : null}
          chart={<RankedBarsChart rows={(data?.groups ?? []).map((row) => ({ name: f.group(row.group), users: row.users }))} config={{ users: { label: t("analytics.kpi.users"), color: "var(--chart-1)" } }} xKey="name" />}
          table={<DataTable caption={t("analytics.sourcesReport.groups")} rows={data?.groups ?? []} rowKey={(row) => row.group} columns={[{ key: "group", label: t("analytics.table.source"), cell: (row) => f.group(row.group) }, { key: "users", label: t("analytics.kpi.users"), numeric: true, cell: (row) => f.count(row.users) }, { key: "sessions", label: t("analytics.table.sessions"), numeric: true, cell: (row) => f.count(row.sessions) }]} />}
        />
        <ChartCard
          id="sources-over-time"
          title={t("analytics.sourcesReport.overTime")}
          sources={["ga4"]}
          loading={isPending}
          empty={!stacked.length}
          chart={<StackedBarsChart rows={stacked} config={config} xKey="bucket" />}
          table={<DataTable caption={t("analytics.sourcesReport.overTime")} rows={data?.overTime ?? []} rowKey={(row) => `${row.bucket}-${row.group}`} columns={[{ key: "bucket", label: t("analytics.table.date"), cell: (row) => f.bucket(row.bucket) }, { key: "group", label: t("analytics.table.source"), cell: (row) => f.group(row.group) }, { key: "users", label: t("analytics.kpi.users"), numeric: true, cell: (row) => f.count(row.users) }]} />}
        />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard
          id="campaigns"
          title={t("analytics.sourcesReport.campaigns")}
          sources={["ga4"]}
          loading={isPending}
          empty={!data?.campaigns.length}
          table={<DataTable caption={t("analytics.sourcesReport.campaigns")} rows={data?.campaigns ?? []} rowKey={(row) => row.campaign} columns={[{ key: "campaign", label: t("analytics.table.campaign"), cell: (row) => <span dir="ltr">{row.campaign}</span> }, { key: "clicks", label: t("analytics.table.clicks"), numeric: true, cell: (row) => f.count(row.clicks) }, { key: "views", label: t("analytics.kpi.views"), numeric: true, cell: (row) => f.count(row.views) }]} />}
        />
        <ChartCard
          id="referrers"
          title={t("analytics.sourcesReport.referrers")}
          sources={["ga4"]}
          loading={isPending}
          empty={!data?.referrers.length}
          table={<DataTable caption={t("analytics.sourcesReport.referrers")} rows={data?.referrers ?? []} rowKey={(row) => row.source} columns={[{ key: "source", label: t("analytics.table.site"), cell: (row) => <span dir="ltr">{row.source}</span> }, { key: "users", label: t("analytics.kpi.users"), numeric: true, cell: (row) => f.count(row.users) }]} />}
        />
      </div>
    </>
  );
}
