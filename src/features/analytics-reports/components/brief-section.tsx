"use client";

import { useTranslation } from "react-i18next";
import { ChartCard } from "@/shared/components/charts/chart-card";
import { DataTable } from "@/shared/components/charts/data-table";
import { useAnalyticsFormat } from "../hooks/use-analytics-format";
import { useReportQuery } from "../hooks/use-report-query";
import { useReport } from "../hooks/use-reports";
import { analyticsService } from "../services/analytics.service";
import { ConnectionNotice } from "./connection-notice";

/** A-STATS-09: views of each daily brief, and which lines readers opened. */
export function BriefSection({ canExport }: { canExport: boolean }) {
  const { t } = useTranslation();
  const f = useAnalyticsFormat();
  const { query, ready } = useReportQuery();
  const { data: report, isPending } = useReport("brief", query, ready);
  const data = report?.data;
  return (
    <>
      <ConnectionNotice sources={report?.sources} />
      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard
          id="briefs"
          title={t("analytics.brief.views")}
          sources={["ga4", "platform"]}
          asOf={report?.sources[0]?.asOf ?? null}
          loading={isPending}
          empty={!data?.briefs.length}
          csvHref={canExport ? analyticsService.csvHref("brief", query) : null}
          table={<DataTable caption={t("analytics.brief.views")} rows={data?.briefs ?? []} rowKey={(row) => `${row.language}-${row.briefDate}`} columns={[{ key: "date", label: t("analytics.table.date"), cell: (row) => f.bucket(row.briefDate) }, { key: "language", label: t("analytics.table.language"), cell: (row) => t(`analytics.languages.${row.language}`) }, { key: "views", label: t("analytics.kpi.views"), numeric: true, cell: (row) => f.count(row.views) }]} />}
        />
        <ChartCard
          id="brief-items"
          title={t("analytics.brief.itemClicks")}
          sources={["ga4"]}
          loading={isPending}
          empty={!data?.itemClicks.length}
          table={<DataTable caption={t("analytics.brief.itemClicks")} rows={data?.itemClicks ?? []} rowKey={(row) => `${row.briefDate}-${row.position}`} columns={[{ key: "date", label: t("analytics.table.date"), cell: (row) => f.bucket(row.briefDate) }, { key: "item", label: t("analytics.brief.item"), cell: (row) => row.headline ?? `#${row.position}` }, { key: "clicks", label: t("analytics.table.clicks"), numeric: true, cell: (row) => f.count(row.clicks) }]} />}
        />
      </div>
    </>
  );
}
