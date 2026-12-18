"use client";

import { useTranslation } from "react-i18next";
import { ChartCard } from "@/shared/components/charts/chart-card";
import { DataTable } from "@/shared/components/charts/data-table";
import { StackedBarsChart } from "@/shared/components/charts/series-charts";
import { useAnalyticsFormat } from "../hooks/use-analytics-format";
import { useRealtime } from "../hooks/use-reports";
import { ConnectionNotice } from "./connection-notice";
import { RankedCard } from "./ranked-card";

/** /dashboard/analytics/realtime (A-STATS-10): readers in the last 30 minutes, refreshed every minute. */
export function RealtimeView() {
  const { t } = useTranslation();
  const f = useAnalyticsFormat();
  const { data: report, isPending, dataUpdatedAt } = useRealtime("all");
  const data = report?.data;
  const minutes = [...(data?.perMinute ?? [])].reverse().map((row) => ({ minute: t("analytics.realtime.minutesAgo", { minutes: row.minutesAgo }), users: row.users }));
  return (
    <div className="flex flex-col gap-4">
      <ConnectionNotice sources={report?.sources} />
      <div className="flex flex-wrap items-end justify-between gap-2 rounded-xl border border-border bg-card p-4">
        <div>
          <p className="text-xs font-semibold text-muted-foreground">{t("analytics.realtime.active")}</p>
          <p className="text-5xl font-bold tabular-nums" aria-live="polite">{f.count(data?.activeUsers)}</p>
        </div>
        {dataUpdatedAt ? <p className="text-xs text-muted-foreground">{t("analytics.realtime.updated", { time: new Date(dataUpdatedAt).toLocaleTimeString(f.language === "ar" ? "ar-KW-u-nu-latn" : "en-GB", { timeStyle: "short", timeZone: "Asia/Kuwait" }) })}</p> : null}
      </div>
      <ChartCard
        id="per-minute"
        title={t("analytics.realtime.perMinute")}
        sources={["ga4_realtime"]}
        loading={isPending}
        empty={!data}
        chart={<StackedBarsChart rows={minutes} config={{ users: { label: t("analytics.kpi.users"), color: "var(--chart-1)" } }} xKey="minute" />}
        table={<DataTable caption={t("analytics.realtime.perMinute")} rows={minutes} rowKey={(row) => row.minute} columns={[{ key: "minute", label: t("analytics.realtime.minute"), cell: (row) => row.minute }, { key: "users", label: t("analytics.kpi.users"), numeric: true, cell: (row) => f.count(row.users) }]} />}
      />
      <div className="grid gap-4 lg:grid-cols-2">
        <RankedCard id="live-pages" title={t("analytics.realtime.pages")} rows={(data?.pages ?? []).map((row) => ({ name: row.title, label: row.title, value: row.views }))} nameLabel={t("analytics.table.page")} valueLabel={t("analytics.kpi.views")} loading={isPending} sources={["ga4_realtime"]} />
        <RankedCard id="live-sources" title={t("analytics.realtime.todaySources")} rows={(data?.todaySources ?? []).map((row) => ({ name: f.group(row.group), label: row.group, value: row.users }))} nameLabel={t("analytics.table.source")} valueLabel={t("analytics.kpi.users")} loading={isPending} sources={["ga4"]} />
        <RankedCard id="live-countries" title={t("analytics.audience.countries")} rows={(data?.countries ?? []).map((row) => ({ name: row.key, label: row.key, value: row.users }))} nameLabel={t("analytics.table.country")} valueLabel={t("analytics.kpi.users")} loading={isPending} sources={["ga4_realtime"]} />
        <RankedCard id="live-devices" title={t("analytics.audience.devices")} rows={(data?.devices ?? []).map((row) => ({ name: row.key, label: row.key, value: row.users }))} nameLabel={t("analytics.table.device")} valueLabel={t("analytics.kpi.users")} loading={isPending} sources={["ga4_realtime"]} />
      </div>
    </div>
  );
}
