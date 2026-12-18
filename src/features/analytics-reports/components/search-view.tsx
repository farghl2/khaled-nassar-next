"use client";

import Link from "next/link";
import { useTranslation } from "react-i18next";
import { ChartCard } from "@/shared/components/charts/chart-card";
import { DataTable } from "@/shared/components/charts/data-table";
import { useAnalyticsFormat } from "../hooks/use-analytics-format";
import { useReportQuery } from "../hooks/use-report-query";
import { useReport } from "../hooks/use-reports";
import { analyticsService } from "../services/analytics.service";
import { ConnectionNotice } from "./connection-notice";

/** Search Console pages are full addresses; show the path, or the text as it came. */
function pathOf(page: string): string {
  try {
    return new URL(page).pathname;
  } catch {
    return page;
  }
}

const linkClass = "inline-flex min-h-11 items-center font-semibold text-primary underline sm:min-h-0";

/** /dashboard/analytics/search (A-STATS-11): what readers search for on the site and on Google. */
export function SearchView({ canExport }: { canExport: boolean }) {
  const { t } = useTranslation();
  const f = useAnalyticsFormat();
  const { query, ready } = useReportQuery();
  const { data: report, isPending } = useReport("search", query, ready);
  const data = report?.data;
  const google = data?.google;
  const terms = (caption: string, rows: readonly { term: string; searches: number }[], draft: boolean) => (
    <DataTable
      caption={caption}
      rows={rows}
      rowKey={(row) => row.term}
      columns={[
        { key: "term", label: t("analytics.table.term"), cell: (row) => row.term },
        { key: "searches", label: t("analytics.table.searches"), numeric: true, cell: (row) => f.count(row.searches) },
        ...(draft ? [{ key: "draft", label: t("analytics.searchReport.action"), cell: (row: { term: string }) => <Link className={linkClass} href={`/dashboard/articles/new?note=${encodeURIComponent(row.term)}`}>{t("analytics.searchReport.startDraft")}</Link> }] : []),
      ]}
    />
  );
  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-base font-bold">{t("analytics.searchReport.site")}</h2>
      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard id="site-top" title={t("analytics.searchReport.topTerms")} sources={["platform"]} loading={isPending} empty={!data?.site.top.length} csvHref={canExport ? analyticsService.csvHref("search", query) : null} table={terms(t("analytics.searchReport.topTerms"), data?.site.top ?? [], false)} />
        <ChartCard id="site-none" title={t("analytics.searchReport.noResults")} sources={["platform"]} loading={isPending} empty={!data?.site.noResults.length} table={terms(t("analytics.searchReport.noResults"), data?.site.noResults ?? [], true)} />
      </div>
      <h2 className="text-base font-bold">{t("analytics.searchReport.google")}</h2>
      <ConnectionNotice sources={report?.sources} />
      <ChartCard
        id="google-queries"
        title={t("analytics.searchReport.queries")}
        sources={["search_console"]}
        asOf={report?.sources[1]?.asOf ?? null}
        loading={isPending}
        empty={!google?.queries.length}
        table={<DataTable caption={t("analytics.searchReport.queries")} rows={google?.queries ?? []} rowKey={(row) => `${row.query}-${row.language}`} columns={[{ key: "query", label: t("analytics.table.term"), cell: (row) => row.query }, { key: "language", label: t("analytics.table.language"), cell: (row) => (row.language ? t(`analytics.languages.${row.language}`) : "—") }, { key: "clicks", label: t("analytics.table.clicks"), numeric: true, cell: (row) => f.count(row.clicks) }, { key: "impressions", label: t("analytics.table.impressions"), numeric: true, cell: (row) => f.count(row.impressions) }, { key: "ctr", label: t("analytics.table.ctr"), numeric: true, cell: (row) => f.percent(row.ctr) }, { key: "position", label: t("analytics.table.position"), numeric: true, cell: (row) => row.position }]} />}
      />
      <ChartCard
        id="low-ctr"
        title={t("analytics.searchReport.lowCtr", { average: f.percent(google?.averageCtr ?? 0) })}
        sources={["search_console"]}
        loading={isPending}
        empty={!google?.lowCtr.length}
        table={<DataTable caption={t("analytics.searchReport.lowCtr", { average: f.percent(google?.averageCtr ?? 0) })} rows={google?.lowCtr ?? []} rowKey={(row) => row.page} columns={[{ key: "page", label: t("analytics.table.page"), cell: (row) => <a className={linkClass} href={row.page} target="_blank" rel="noopener" dir="ltr">{pathOf(row.page)}</a> }, { key: "impressions", label: t("analytics.table.impressions"), numeric: true, cell: (row) => f.count(row.impressions) }, { key: "ctr", label: t("analytics.table.ctr"), numeric: true, cell: (row) => f.percent(row.ctr) }]} />}
      />
    </div>
  );
}
