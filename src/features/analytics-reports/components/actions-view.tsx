"use client";

import { useTranslation } from "react-i18next";
import { ChartCard } from "@/shared/components/charts/chart-card";
import { DataTable } from "@/shared/components/charts/data-table";
import { KpiTile } from "@/shared/components/charts/kpi-tile";
import { TimeSeriesChart } from "@/shared/components/charts/series-charts";
import { useAnalyticsFormat } from "../hooks/use-analytics-format";
import { useReportQuery } from "../hooks/use-report-query";
import { useReport } from "../hooks/use-reports";
import { analyticsService } from "../services/analytics.service";
import { ConnectionNotice } from "./connection-notice";

const LATER = ["newsletter", "questions", "corrections", "proofreading"] as const;

/** /dashboard/analytics/actions (A-STATS-13): WhatsApp joins, shares, the reading funnel; phase 2 actions as "later". */
export function ActionsView({ canExport }: { canExport: boolean }) {
  const { t } = useTranslation();
  const f = useAnalyticsFormat();
  const { query, ready } = useReportQuery();
  const { data: report, isPending } = useReport("actions", query, ready);
  const data = report?.data;
  const funnel = data ? [{ step: t("analytics.actions.viewed"), value: data.funnel.viewed }, { step: t("analytics.actions.reached75"), value: data.funnel.reached75 }, { step: t("analytics.actions.acted"), value: data.funnel.acted }] : [];
  return (
    <div className="flex flex-col gap-4">
      <ConnectionNotice sources={report?.sources} />
      <div className="grid grid-cols-2 gap-3">
        {(data?.totals ?? []).map((total) => (
          <KpiTile key={total.event} label={t(`analytics.actions.${total.event}`)} kpi={{ value: total.count, previous: total.previous, change: total.previous === null ? null : total.previous === 0 ? (total.count > 0 ? "new" : 0) : (total.count - total.previous) / total.previous, trend: [] }} format={f.count} />
        ))}
      </div>
      <ChartCard
        id="actions-over-time"
        title={t("analytics.actions.overTime")}
        sources={["ga4"]}
        asOf={report?.sources[0]?.asOf ?? null}
        loading={isPending}
        empty={!data?.overTime.length}
        csvHref={canExport ? analyticsService.csvHref("actions", query) : null}
        chart={<TimeSeriesChart rows={(data?.overTime ?? []).map((row) => ({ ...row, bucket: f.bucket(row.bucket) }))} config={{ whatsappJoins: { label: t("analytics.actions.whatsapp_join_click"), color: "var(--chart-1)" }, shares: { label: t("analytics.actions.share_click"), color: "var(--chart-2)" } }} xKey="bucket" />}
        table={<DataTable caption={t("analytics.actions.overTime")} rows={data?.overTime ?? []} rowKey={(row) => row.bucket} columns={[{ key: "bucket", label: t("analytics.table.date"), cell: (row) => f.bucket(row.bucket) }, { key: "joins", label: t("analytics.actions.whatsapp_join_click"), numeric: true, cell: (row) => f.count(row.whatsappJoins) }, { key: "shares", label: t("analytics.actions.share_click"), numeric: true, cell: (row) => f.count(row.shares) }]} />}
      />
      <ChartCard
        id="funnel"
        title={t("analytics.actions.funnel")}
        sources={["ga4"]}
        loading={isPending}
        empty={!data}
        table={
          <ol className="flex flex-col gap-2">
            {funnel.map((step) => (
              <li key={step.step} className="flex flex-col gap-1">
                <span className="flex justify-between text-sm"><span>{step.step}</span><span className="font-semibold tabular-nums">{f.count(step.value)}</span></span>
                <span aria-hidden className="h-3 rounded-full bg-primary" style={{ width: `${funnel[0]?.value ? Math.max(2, (step.value / funnel[0].value) * 100) : 0}%` }} />
              </li>
            ))}
          </ol>
        }
      />
      <ChartCard id="later" title={t("analytics.actions.laterTitle")} table={<ul className="flex flex-col gap-1 text-sm text-muted-foreground">{LATER.map((item) => <li key={item}>{t(`analytics.actions.later.${item}`)} · {t("analytics.later")}</li>)}</ul>} />
    </div>
  );
}
