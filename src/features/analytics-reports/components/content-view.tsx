"use client";

import Link from "next/link";
import { ArrowDownUp, ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { ChartCard } from "@/shared/components/charts/chart-card";
import { DataTable } from "@/shared/components/charts/data-table";
import { Button } from "@/shared/components/ui/button";
import type { ContentRowDto } from "@/shared/contracts/analytics.contract";
import { useAnalyticsFormat } from "../hooks/use-analytics-format";
import { useContentQuery } from "../hooks/use-report-query";
import { useReport } from "../hooks/use-reports";
import { analyticsService } from "../services/analytics.service";
import { ConnectionNotice } from "./connection-notice";
import { ContentFilters } from "./content-filters";

type Sort = "publishedAt" | "views" | "users" | "engagementSeconds" | "reached75" | "shares" | "platformViews";

/** /dashboard/analytics/content (A-STATS-06): every article of the period; sorted, filtered and paged by the server. */
export function ContentView({ canExport }: { canExport: boolean }) {
  const { t } = useTranslation();
  const f = useAnalyticsFormat();
  const { query, ready, content, setContent } = useContentQuery();
  const { data: report, isPending } = useReport("content", query, ready);
  const data = report?.data;
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  const sortable = (key: Sort, label: string) => (
    <button type="button" className="inline-flex min-h-11 items-center gap-1 font-semibold sm:min-h-0" aria-label={t("analytics.content.sortBy", { column: label })} onClick={() => void setContent({ sort: key, direction: content.sort === key && content.direction === "desc" ? "asc" : "desc", page: 1 })}>
      {label}
      <ArrowDownUp className="size-3" aria-hidden />
    </button>
  );
  const number = (key: Sort & keyof ContentRowDto, label: string, format = f.count) => ({ key, label: sortable(key, label), numeric: true, cell: (row: ContentRowDto) => format(row[key] as number | null) });
  return (
    <div className="flex flex-col gap-4">
      <ConnectionNotice sources={report?.sources} />
      <ContentFilters filters={data?.filters} />
      <ChartCard
        id="content"
        title={t("analytics.content.title", { total: f.count(data?.total ?? 0) })}
        sources={["ga4", "platform"]}
        asOf={report?.sources[0]?.asOf ?? null}
        loading={isPending}
        empty={!data?.rows.length}
        csvHref={canExport ? analyticsService.csvHref("content", query) : null}
        table={
          <DataTable
            caption={t("analytics.content.caption")}
            rows={data?.rows ?? []}
            rowKey={(row) => `${row.articleId}-${row.language}`}
            columns={[
              { key: "title", label: t("analytics.table.title"), cell: (row) => <Link href={`/dashboard/analytics/content/${row.articleId}`} className="inline-flex min-h-11 max-w-72 items-center font-semibold hover:underline sm:min-h-0">{row.title}</Link> },
              { key: "language", label: t("analytics.table.language"), cell: (row) => t(`analytics.languages.${row.language}`) },
              { key: "publishedAt", label: sortable("publishedAt", t("analytics.table.publishedAt")), cell: (row) => new Date(row.publishedAt).toLocaleDateString(f.language === "ar" ? "ar-KW-u-nu-latn" : "en-GB", { dateStyle: "medium", timeZone: "Asia/Kuwait" }) },
              number("views", t("analytics.kpi.views")),
              number("users", t("analytics.kpi.users")),
              number("engagementSeconds", t("analytics.kpi.engagement"), f.duration),
              number("reached75", t("analytics.table.reached75")),
              number("shares", t("analytics.table.shares")),
              number("platformViews", t("analytics.kpi.platformViews")),
            ]}
          />
        }
      />
      <nav aria-label={t("analytics.content.pages")} className="flex items-center justify-center gap-3">
        <Button variant="outline" className="min-h-11 sm:min-h-9" disabled={content.page <= 1} onClick={() => void setContent({ page: content.page - 1 })}>
          <ChevronRight className="size-4 ltr:rotate-180" aria-hidden />
          {t("analytics.content.previous")}
        </Button>
        <span className="text-sm tabular-nums">{t("analytics.content.pageOf", { page: content.page, pages })}</span>
        <Button variant="outline" className="min-h-11 sm:min-h-9" disabled={content.page >= pages} onClick={() => void setContent({ page: content.page + 1 })}>
          {t("analytics.content.next")}
          <ChevronLeft className="size-4 ltr:rotate-180" aria-hidden />
        </Button>
      </nav>
    </div>
  );
}
