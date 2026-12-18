"use client";

import Link from "next/link";
import { BadgeCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import { ChartCard } from "@/shared/components/charts/chart-card";
import { DataTable } from "@/shared/components/charts/data-table";
import { StackedBarsChart } from "@/shared/components/charts/series-charts";
import { useAnalyticsFormat } from "../hooks/use-analytics-format";
import { useReportQuery } from "../hooks/use-report-query";
import { useReport } from "../hooks/use-reports";
import { analyticsService } from "../services/analytics.service";

const GROUPS = ["answer", "training", "other"] as const;

/** A-STATS-17: AI crawler visits from our own counter: per day, per bot, the most visited paths, and the unvisited. */
export function CrawlersSection({ canExport }: { canExport: boolean }) {
  const { t } = useTranslation();
  const f = useAnalyticsFormat();
  const { query, ready } = useReportQuery();
  const { data: report, isPending } = useReport("crawlers", query, ready);
  const data = report?.data;
  const days = [...new Set((data?.perDay ?? []).map((row) => row.day))];
  const stacked = days.map((day) => ({ day: f.bucket(day), ...Object.fromEntries(GROUPS.map((group) => [group, (data?.perDay ?? []).filter((row) => row.day === day && row.group === group).reduce((sum, row) => sum + row.visits, 0)])) }));
  const config = Object.fromEntries(GROUPS.map((group, index) => [group, { label: t(`analytics.crawlers.groups.${group}`), color: `var(--chart-${index + 1})` }]));
  return (
    <>
      <h2 className="text-base font-bold">{t("analytics.crawlers.title")}</h2>
      <ChartCard
        id="crawler-days"
        title={t("analytics.crawlers.perDay")}
        sources={["platform"]}
        loading={isPending}
        empty={!stacked.length}
        csvHref={canExport ? analyticsService.csvHref("crawlers", query) : null}
        chart={<StackedBarsChart rows={stacked} config={config} xKey="day" />}
        table={<DataTable caption={t("analytics.crawlers.perDay")} rows={data?.perDay ?? []} rowKey={(row) => `${row.day}-${row.group}`} columns={[{ key: "day", label: t("analytics.table.date"), cell: (row) => f.bucket(row.day) }, { key: "group", label: t("analytics.crawlers.group"), cell: (row) => t(`analytics.crawlers.groups.${row.group}`) }, { key: "visits", label: t("analytics.crawlers.visits"), numeric: true, cell: (row) => f.count(row.visits) }]} />}
      />
      <ChartCard
        id="bots"
        title={t("analytics.crawlers.bots")}
        sources={["platform"]}
        loading={isPending}
        empty={!data?.bots.length}
        table={<DataTable caption={t("analytics.crawlers.bots")} rows={data?.bots ?? []} rowKey={(row) => row.bot} columns={[{ key: "bot", label: t("analytics.crawlers.bot"), cell: (row) => <span dir="ltr" className="inline-flex items-center gap-1">{row.bot}{row.verified > 0 ? <BadgeCheck className="size-4 text-success" aria-label={t("analytics.crawlers.verified")} /> : null}</span> }, { key: "group", label: t("analytics.crawlers.group"), cell: (row) => t(`analytics.crawlers.groups.${row.group}`) }, { key: "visits", label: t("analytics.crawlers.visits"), numeric: true, cell: (row) => f.count(row.visits) }, { key: "refused", label: t("analytics.crawlers.refused"), numeric: true, cell: (row) => f.count(row.refused) }]} />}
      />
      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard id="crawler-paths" title={t("analytics.crawlers.paths")} sources={["platform"]} loading={isPending} empty={!data?.paths.length} table={<DataTable caption={t("analytics.crawlers.paths")} rows={data?.paths ?? []} rowKey={(row) => row.path} columns={[{ key: "path", label: t("analytics.table.page"), cell: (row) => <span dir="ltr">{row.path}</span> }, { key: "visits", label: t("analytics.crawlers.visits"), numeric: true, cell: (row) => f.count(row.visits) }]} />} />
        <ChartCard id="unvisited" title={t("analytics.crawlers.unvisited")} sources={["platform"]} loading={isPending} empty={!data?.unvisited.length} table={<DataTable caption={t("analytics.crawlers.unvisited")} rows={data?.unvisited ?? []} rowKey={(row) => `${row.articleId}-${row.language}`} columns={[{ key: "title", label: t("analytics.table.title"), cell: (row) => <Link href={row.path} className="inline-flex min-h-11 items-center font-semibold hover:underline sm:min-h-0">{row.title}</Link> }, { key: "language", label: t("analytics.table.language"), cell: (row) => t(`analytics.languages.${row.language}`) }]} />} />
      </div>
    </>
  );
}
