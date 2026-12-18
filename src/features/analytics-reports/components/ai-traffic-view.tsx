"use client";

import Link from "next/link";
import { useTranslation } from "react-i18next";
import { ChartCard } from "@/shared/components/charts/chart-card";
import { DataTable } from "@/shared/components/charts/data-table";
import { KpiTile } from "@/shared/components/charts/kpi-tile";
import { StackedBarsChart } from "@/shared/components/charts/series-charts";
import { AI_ASSISTANTS } from "@/shared/vocabulary/analytics";
import { useAnalyticsFormat } from "../hooks/use-analytics-format";
import { useReportQuery } from "../hooks/use-report-query";
import { useReport } from "../hooks/use-reports";
import { analyticsService } from "../services/analytics.service";
import { ConnectionNotice } from "./connection-notice";
import { CrawlersSection } from "./crawlers-section";
import { RankedCard } from "./ranked-card";

/** /dashboard/analytics/ai (A-STATS-16, A-STATS-17): readers sent by AI assistants, then AI crawlers. */
export function AiTrafficView({ canExport }: { canExport: boolean }) {
  const { t } = useTranslation();
  const f = useAnalyticsFormat();
  const { query, ready } = useReportQuery();
  const { data: report, isPending } = useReport("ai-traffic", query, ready);
  const data = report?.data;
  const assistants = AI_ASSISTANTS.filter((assistant) => data?.overTime.some((row) => row.assistant === assistant));
  const buckets = [...new Set((data?.overTime ?? []).map((row) => row.bucket))];
  const stacked = buckets.map((bucket) => ({ bucket: f.bucket(bucket), ...Object.fromEntries(assistants.map((assistant) => [assistant, data?.overTime.find((row) => row.bucket === bucket && row.assistant === assistant)?.users ?? 0])) }));
  const config = Object.fromEntries(assistants.map((assistant, index) => [assistant, { label: t(`analytics.assistants.${assistant}`), color: `var(--chart-${(index % 5) + 1})` }]));
  return (
    <div className="flex flex-col gap-4">
      <ConnectionNotice sources={report?.sources} />
      <div className="grid grid-cols-2 gap-3">
        <KpiTile label={t("analytics.ai.users")} kpi={data ? { value: data.aiUsers, previous: null, change: null, trend: [] } : null} format={f.count} />
        <KpiTile label={t("analytics.ai.share")} kpi={data ? { value: data.share, previous: null, change: null, trend: [] } : null} format={f.percent} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <RankedCard id="assistants" title={t("analytics.ai.assistants")} rows={(data?.assistants ?? []).map((row) => ({ name: t(`analytics.assistants.${row.assistant}`), label: row.assistant, value: row.users }))} nameLabel={t("analytics.ai.assistant")} valueLabel={t("analytics.kpi.users")} loading={isPending} asOf={report?.sources[0]?.asOf ?? null} csvHref={canExport ? analyticsService.csvHref("ai-traffic", query) : null} />
        <ChartCard
          id="assistants-over-time"
          title={t("analytics.ai.overTime")}
          sources={["ga4"]}
          loading={isPending}
          empty={!stacked.length}
          chart={<StackedBarsChart rows={stacked} config={config} xKey="bucket" />}
          table={<DataTable caption={t("analytics.ai.overTime")} rows={data?.overTime ?? []} rowKey={(row) => `${row.bucket}-${row.assistant}`} columns={[{ key: "bucket", label: t("analytics.table.date"), cell: (row) => f.bucket(row.bucket) }, { key: "assistant", label: t("analytics.ai.assistant"), cell: (row) => t(`analytics.assistants.${row.assistant}`) }, { key: "users", label: t("analytics.kpi.users"), numeric: true, cell: (row) => f.count(row.users) }]} />}
        />
      </div>
      <ChartCard
        id="ai-landing"
        title={t("analytics.ai.landingPages")}
        sources={["ga4"]}
        loading={isPending}
        empty={!data?.landingPages.length}
        table={<DataTable caption={t("analytics.ai.landingPages")} rows={data?.landingPages ?? []} rowKey={(row) => row.path} columns={[{ key: "path", label: t("analytics.table.page"), cell: (row) => <Link href={row.path} dir="ltr" className="inline-flex min-h-11 items-center font-semibold hover:underline sm:min-h-0">{row.path}</Link> }, { key: "users", label: t("analytics.kpi.users"), numeric: true, cell: (row) => f.count(row.users) }]} />}
      />
      <p className="text-xs text-muted-foreground">{t("analytics.ai.listNote")}</p>
      <CrawlersSection canExport={canExport} />
    </div>
  );
}
