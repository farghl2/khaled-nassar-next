"use client";

import Link from "next/link";
import { useTranslation } from "react-i18next";
import { ChartCard } from "@/shared/components/charts/chart-card";
import { DataTable } from "@/shared/components/charts/data-table";
import { TimeSeriesChart } from "@/shared/components/charts/series-charts";
import { useAnalyticsFormat } from "../hooks/use-analytics-format";
import { useReportQuery } from "../hooks/use-report-query";
import { useArticleReport } from "../hooks/use-reports";
import { ArticleReportDetails } from "./article-report-details";
import { ConnectionNotice } from "./connection-notice";

/** /dashboard/analytics/content/{id} (A-STATS-07): one article against the median of recent ones. */
export function ArticleReportView({ articleId }: { articleId: string }) {
  const { t } = useTranslation();
  const f = useAnalyticsFormat();
  const { query, ready } = useReportQuery();
  const { data: report, isPending, isError } = useArticleReport(articleId, query, ready);
  if (isError)
    return (
      <div role="status" className="rounded-xl border border-border bg-card p-6 text-center">
        <p className="font-semibold">{t("analytics.article.notFound")}</p>
        <Link href="/dashboard/analytics/content" className="mt-2 inline-flex min-h-11 items-center font-semibold text-primary underline">
          {t("analytics.article.backToContent")}
        </Link>
      </div>
    );
  const data = report?.data;
  const first = data?.article.translations[0];
  const engagementNote = data?.siteEngagementSeconds ? t("analytics.article.siteAverage", { time: f.duration(data.siteEngagementSeconds) }) : null;
  return (
    <div className="flex flex-col gap-4">
      <ConnectionNotice sources={report?.sources} />
      {first ? <h2 className="text-lg font-bold">{first.title}</h2> : null}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile label={t("analytics.kpi.views")} value={f.count(data?.views)} />
        <Tile label={t("analytics.kpi.users")} value={f.count(data?.users)} />
        <Tile label={t("analytics.kpi.engagement")} value={f.duration(data?.engagementSeconds)} note={engagementNote} />
        <Tile label={t("analytics.kpi.platformViews")} value={f.count((data?.platformViews ?? []).reduce((sum, row) => sum + row.views, 0))} />
      </div>
      <ChartCard
        id="first-72-hours"
        title={t("analytics.article.first72")}
        sources={["ga4"]}
        asOf={report?.sources[0]?.asOf ?? null}
        loading={isPending}
        empty={!data?.curve}
        chart={<TimeSeriesChart rows={(data?.curve ?? []).map((point) => ({ hour: point.hour, views: point.views, median: point.median }))} config={{ views: { label: t("analytics.article.thisArticle"), color: "var(--chart-1)" }, median: { label: t("analytics.article.median"), color: "var(--chart-5)" } }} xKey="hour" />}
        table={<DataTable caption={t("analytics.article.first72")} rows={data?.curve ?? []} rowKey={(row) => String(row.hour)} columns={[{ key: "hour", label: t("analytics.article.hour"), cell: (row) => row.hour }, { key: "views", label: t("analytics.article.thisArticle"), numeric: true, cell: (row) => f.count(row.views) }, { key: "median", label: t("analytics.article.median"), numeric: true, cell: (row) => f.count(row.median) }]} />}
      />
      {data ? <ArticleReportDetails data={data} loading={isPending} /> : null}
    </div>
  );
}

function Tile({ label, value, note }: { label: string; value: string; note?: string | null }) {
  return (
    <div className="flex flex-col gap-1 rounded-xl border border-border bg-card p-4">
      <p className="text-xs font-semibold text-muted-foreground">{label}</p>
      <p className="text-2xl font-bold tabular-nums">{value}</p>
      {note ? <p className="text-xs text-muted-foreground">{note}</p> : null}
    </div>
  );
}
