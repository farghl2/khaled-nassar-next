"use client";

import Link from "next/link";
import { useTranslation } from "react-i18next";
import { ChartCard } from "@/shared/components/charts/chart-card";
import { DataTable } from "@/shared/components/charts/data-table";
import { DonutChart, RankedBarsChart, TimeSeriesChart } from "@/shared/components/charts/series-charts";
import { KpiTile } from "@/shared/components/charts/kpi-tile";
import { useAnalyticsFormat } from "../hooks/use-analytics-format";
import { useReportQuery } from "../hooks/use-report-query";
import { useReport } from "../hooks/use-reports";
import { analyticsService } from "../services/analytics.service";
import { ConnectionNotice } from "./connection-notice";
import { SummaryLine } from "./summary-line";

/** /dashboard/analytics (A-STATS-01): the summary line, six numbers, the trend, top articles and sources. */
export function OverviewView({ canExport }: { canExport: boolean }) {
  const { t } = useTranslation();
  const f = useAnalyticsFormat();
  const { query, ready } = useReportQuery();
  const { data: report, isPending } = useReport("overview", query, ready);
  const data = report?.data;
  const asOf = report?.sources[0]?.asOf ?? null;
  const usersConfig = { users: { label: t("analytics.kpi.users"), color: "var(--chart-1)" }, views: { label: t("analytics.kpi.views"), color: "var(--chart-2)" } };
  return (
    <div className="flex flex-col gap-4">
      <ConnectionNotice sources={report?.sources} />
      {data?.summary ? <SummaryLine summary={data.summary} /> : null}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
        <KpiTile label={t("analytics.kpi.users")} kpi={data?.users ?? null} format={f.count} />
        <KpiTile label={t("analytics.kpi.views")} kpi={data?.views ?? null} format={f.count} />
        <KpiTile label={t("analytics.kpi.engagement")} kpi={data?.engagementSeconds ?? null} format={f.duration} />
        <KpiTile label={t("analytics.kpi.weeklyReturning")} kpi={data?.weeklyReturning ?? null} format={f.count} main />
        <KpiTile label={t("analytics.kpi.whatsappFollowers")} kpi={data?.whatsappFollowers ?? null} format={f.count} note={data && !data.whatsappFollowers ? t("analytics.kpi.addCounts") : undefined} />
        <KpiTile label={t("analytics.kpi.articlesPublished")} kpi={data?.articlesPublished ?? null} format={f.count} />
      </div>
      <p className="text-xs text-muted-foreground">
        {t("analytics.kpi.platformViews")}: <span className="font-semibold tabular-nums">{f.count(data?.platformViews.value)}</span> · {t("analytics.kpi.platformViewsNote")}
      </p>
      <ChartCard
        id="users-over-time"
        title={t("analytics.overview.usersOverTime")}
        sources={["ga4"]}
        asOf={asOf}
        loading={isPending}
        empty={!data?.usersOverTime.length}
        csvHref={canExport ? analyticsService.csvHref("overview", query) : null}
        chart={<TimeSeriesChart rows={(data?.usersOverTime ?? []).map((point) => ({ ...point, bucket: f.bucket(point.bucket) }))} config={usersConfig} xKey="bucket" />}
        table={<DataTable caption={t("analytics.overview.usersOverTime")} rows={data?.usersOverTime ?? []} rowKey={(row) => row.bucket} columns={[{ key: "bucket", label: t("analytics.table.date"), cell: (row) => f.bucket(row.bucket) }, { key: "users", label: t("analytics.kpi.users"), numeric: true, cell: (row) => f.count(row.users) }, { key: "views", label: t("analytics.kpi.views"), numeric: true, cell: (row) => f.count(row.views) }]} />}
      />
      <div className="grid gap-4 lg:grid-cols-3">
        <ChartCard
          id="top-articles"
          title={t("analytics.overview.topArticles")}
          sources={["ga4"]}
          loading={isPending}
          empty={!data?.topArticles.length}
          table={<DataTable caption={t("analytics.overview.topArticles")} rows={data?.topArticles ?? []} rowKey={(row) => row.articleId} columns={[{ key: "title", label: t("analytics.table.title"), cell: (row) => <Link className="inline-flex min-h-11 items-center font-semibold hover:underline sm:min-h-0" href={`/dashboard/analytics/content/${row.articleId}`}>{row.title}</Link> }, { key: "views", label: t("analytics.kpi.views"), numeric: true, cell: (row) => f.count(row.views) }]} />}
        />
        <ChartCard
          id="top-sources"
          title={t("analytics.overview.topSources")}
          sources={["ga4"]}
          loading={isPending}
          empty={!data?.topSources.length}
          chart={<RankedBarsChart rows={(data?.topSources ?? []).map((row) => ({ name: f.group(row.group), users: row.users }))} config={{ users: { label: t("analytics.kpi.users"), color: "var(--chart-1)" } }} xKey="name" className="h-56" />}
          table={<DataTable caption={t("analytics.overview.topSources")} rows={data?.topSources ?? []} rowKey={(row) => row.group} columns={[{ key: "group", label: t("analytics.table.source"), cell: (row) => f.group(row.group) }, { key: "users", label: t("analytics.kpi.users"), numeric: true, cell: (row) => f.count(row.users) }]} />}
        />
        <ChartCard
          id="languages"
          title={t("analytics.overview.languages")}
          sources={["ga4"]}
          loading={isPending}
          empty={!data?.languages.length}
          chart={<DonutChart rows={(data?.languages ?? []).map((row) => ({ name: t(`analytics.languages.${row.language}`), views: row.views }))} config={Object.fromEntries((data?.languages ?? []).map((row, index) => [t(`analytics.languages.${row.language}`), { label: `${t(`analytics.languages.${row.language}`)} · ${f.count(row.views)}`, color: `var(--chart-${index + 1})` }]))} xKey="name" valueKey="views" />}
          table={<DataTable caption={t("analytics.overview.languages")} rows={data?.languages ?? []} rowKey={(row) => row.language} columns={[{ key: "language", label: t("analytics.table.language"), cell: (row) => t(`analytics.languages.${row.language}`) }, { key: "views", label: t("analytics.kpi.views"), numeric: true, cell: (row) => f.count(row.views) }]} />}
        />
      </div>
    </div>
  );
}
