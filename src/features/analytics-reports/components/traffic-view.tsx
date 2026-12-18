"use client";

import Link from "next/link";
import { Megaphone, Newspaper, Siren } from "lucide-react";
import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import { ChartCard } from "@/shared/components/charts/chart-card";
import { DataTable } from "@/shared/components/charts/data-table";
import { TimeSeriesChart } from "@/shared/components/charts/series-charts";
import type { TrafficReportDto } from "@/shared/contracts/analytics.contract";
import { useAnalyticsFormat } from "../hooks/use-analytics-format";
import { useReportQuery } from "../hooks/use-report-query";
import { useReport } from "../hooks/use-reports";
import { analyticsService } from "../services/analytics.service";
import { ConnectionNotice } from "./connection-notice";
import { SourcesSection } from "./sources-section";

type Marker = NonNullable<TrafficReportDto["data"]>["markers"][number];
const MARKER_ICON = { article: Newspaper, breaking: Siren, brief: Megaphone } as const;

/** /dashboard/analytics/traffic (A-STATS-02, A-STATS-03): traffic with what was published, then the sources. */
export function TrafficView({ canExport }: { canExport: boolean }) {
  const { t } = useTranslation();
  const f = useAnalyticsFormat();
  const { query, ready } = useReportQuery();
  const { data: report, isPending } = useReport("traffic", query, ready);
  const data = report?.data;
  const previous = data?.previous ?? [];
  const rows = (data?.series ?? []).map((point, index) => ({ bucket: f.bucket(point.bucket), users: point.users, views: point.views, ...(data?.previous ? { previousUsers: previous[index]?.users ?? null } : {}) }));
  const config = {
    users: { label: t("analytics.kpi.users"), color: "var(--chart-1)" },
    views: { label: t("analytics.kpi.views"), color: "var(--chart-2)" },
    ...(data?.previous ? { previousUsers: { label: t("analytics.traffic.previousUsers"), color: "var(--chart-5)" } } : {}),
  };
  return (
    <div className="flex flex-col gap-4">
      <ConnectionNotice sources={report?.sources} />
      <ChartCard
        id="traffic"
        title={t("analytics.traffic.title")}
        sources={["ga4", "platform"]}
        asOf={report?.sources[0]?.asOf ?? null}
        loading={isPending}
        empty={!rows.length}
        csvHref={canExport ? analyticsService.csvHref("traffic", query) : null}
        chart={<TimeSeriesChart rows={rows} config={config} xKey="bucket" />}
        table={<DataTable caption={t("analytics.traffic.title")} rows={data?.series ?? []} rowKey={(row) => row.bucket} columns={[{ key: "bucket", label: t("analytics.table.date"), cell: (row) => f.bucket(row.bucket) }, { key: "users", label: t("analytics.kpi.users"), numeric: true, cell: (row) => f.count(row.users) }, { key: "views", label: t("analytics.kpi.views"), numeric: true, cell: (row) => f.count(row.views) }]} />}
      />
      <ChartCard
        id="published"
        title={t("analytics.traffic.published")}
        sources={["platform"]}
        loading={isPending}
        empty={!data?.markers.length}
        table={<DataTable caption={t("analytics.traffic.published")} rows={data?.markers ?? []} rowKey={(row, index) => `${row.at}-${index}`} columns={markerColumns(t, f)} />}
      />
      <SourcesSection canExport={canExport} />
    </div>
  );
}

function markerColumns(t: TFunction, f: ReturnType<typeof useAnalyticsFormat>) {
  return [
    {
      key: "kind",
      label: t("analytics.table.kind"),
      cell: (row: Marker) => {
        const Icon = MARKER_ICON[row.kind];
        return (
          <span className="inline-flex items-center gap-1.5">
            <Icon className={row.kind === "breaking" ? "size-4 text-destructive" : "size-4 text-muted-foreground"} aria-hidden />
            {t(`analytics.traffic.marker.${row.kind}`)}
          </span>
        );
      },
    },
    { key: "at", label: t("analytics.table.publishedAt"), cell: (row: Marker) => new Date(row.at).toLocaleString(f.language === "ar" ? "ar-KW-u-nu-latn" : "en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kuwait" }) },
    { key: "title", label: t("analytics.table.title"), cell: (row: Marker) => <Link href={row.path} className="inline-flex min-h-11 items-center font-semibold hover:underline sm:min-h-0">{row.title}</Link> },
    { key: "views", label: t("analytics.kpi.platformViews"), numeric: true, cell: (row: Marker) => f.count(row.views) },
  ];
}
