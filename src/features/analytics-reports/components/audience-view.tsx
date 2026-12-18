"use client";

import { useTranslation } from "react-i18next";
import { ChartCard } from "@/shared/components/charts/chart-card";
import { DataTable } from "@/shared/components/charts/data-table";
import { Heatmap } from "@/shared/components/charts/heatmap";
import { TimeSeriesChart } from "@/shared/components/charts/series-charts";
import { useAnalyticsFormat } from "../hooks/use-analytics-format";
import { useReportQuery } from "../hooks/use-report-query";
import { useReport } from "../hooks/use-reports";
import { analyticsService } from "../services/analytics.service";
import { ConnectionNotice } from "./connection-notice";
import { RankedCard } from "./ranked-card";

const ranked = (rows: readonly { key: string; users: number }[] | undefined) => (rows ?? []).map((row) => ({ name: row.key, label: row.key, value: row.users }));

/** /dashboard/analytics/audience (A-STATS-04): where readers are, on what, new or returning, and when. */
export function AudienceView({ canExport }: { canExport: boolean }) {
  const { t } = useTranslation();
  const f = useAnalyticsFormat();
  const { query, ready } = useReportQuery();
  const { data: report, isPending } = useReport("audience", query, ready);
  const data = report?.data;
  const users = t("analytics.kpi.users");
  const returning = (data?.newVsReturning ?? []).map((row) => ({ bucket: f.bucket(row.bucket), new: row.new, returning: row.returning }));
  return (
    <div className="flex flex-col gap-4">
      <ConnectionNotice sources={report?.sources} />
      <div className="grid gap-4 lg:grid-cols-2">
        <RankedCard id="countries" title={t("analytics.audience.countries")} rows={ranked(data?.countries)} nameLabel={t("analytics.table.country")} valueLabel={users} loading={isPending} asOf={report?.sources[0]?.asOf ?? null} csvHref={canExport ? analyticsService.csvHref("audience", query) : null} />
        <RankedCard id="kuwait-cities" title={t("analytics.audience.kuwaitCities")} rows={ranked(data?.kuwaitCities)} nameLabel={t("analytics.table.city")} valueLabel={users} loading={isPending} />
        <RankedCard id="devices" title={t("analytics.audience.devices")} rows={ranked(data?.devices)} nameLabel={t("analytics.table.device")} valueLabel={users} loading={isPending} />
        <RankedCard id="systems" title={t("analytics.audience.systems")} rows={ranked(data?.operatingSystems)} nameLabel={t("analytics.table.system")} valueLabel={users} loading={isPending} />
        <RankedCard id="site-languages" title={t("analytics.overview.languages")} rows={(data?.siteLanguages ?? []).map((row) => ({ name: t(`analytics.languages.${row.language}`), label: row.language, value: row.users }))} nameLabel={t("analytics.table.language")} valueLabel={users} loading={isPending} />
        <RankedCard id="browser-languages" title={t("analytics.audience.browserLanguages")} rows={ranked(data?.browserLanguages)} nameLabel={t("analytics.table.language")} valueLabel={users} loading={isPending} />
      </div>
      <ChartCard
        id="new-vs-returning"
        title={t("analytics.audience.newVsReturning")}
        sources={["ga4"]}
        loading={isPending}
        empty={!returning.length}
        chart={<TimeSeriesChart rows={returning} config={{ new: { label: t("analytics.audience.new"), color: "var(--chart-2)" }, returning: { label: t("analytics.audience.returning"), color: "var(--chart-1)" } }} xKey="bucket" area />}
        table={<DataTable caption={t("analytics.audience.newVsReturning")} rows={data?.newVsReturning ?? []} rowKey={(row) => row.bucket} columns={[{ key: "bucket", label: t("analytics.table.date"), cell: (row) => f.bucket(row.bucket) }, { key: "new", label: t("analytics.audience.new"), numeric: true, cell: (row) => f.count(row.new) }, { key: "returning", label: t("analytics.audience.returning"), numeric: true, cell: (row) => f.count(row.returning) }]} />}
      />
      <ChartCard id="heatmap" title={t("analytics.audience.heatmap")} sources={["ga4"]} loading={isPending} empty={!data?.heatmap.length} table={<Heatmap cells={data?.heatmap ?? []} caption={t("analytics.audience.heatmap")} />} />
    </div>
  );
}
