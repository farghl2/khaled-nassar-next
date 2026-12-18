"use client";

import Link from "next/link";
import { useTranslation } from "react-i18next";
import { ChartCard } from "@/shared/components/charts/chart-card";
import { DataTable } from "@/shared/components/charts/data-table";
import type { ArticleReportDto } from "@/shared/contracts/analytics.contract";
import { useAnalyticsFormat } from "../hooks/use-analytics-format";
import { RankedCard } from "./ranked-card";

type Data = NonNullable<ArticleReportDto["data"]>;

/** The article report's sources, reading depth, shares and its two languages side by side. */
export function ArticleReportDetails({ data, loading }: { data: Data; loading: boolean }) {
  const { t } = useTranslation();
  const f = useAnalyticsFormat();
  const languages = data.article.translations.map((translation) => translation.language);
  const missing = (["ar", "en"] as const).filter((language) => !languages.includes(language));
  return (
    <>
      <div className="grid gap-4 lg:grid-cols-3">
        <RankedCard id="article-sources" title={t("analytics.overview.topSources")} rows={data.sources.map((row) => ({ name: f.group(row.group), label: row.group, value: row.users }))} nameLabel={t("analytics.table.source")} valueLabel={t("analytics.kpi.users")} loading={loading} />
        <RankedCard id="scroll-depth" title={t("analytics.article.scroll")} rows={data.scroll.map((row) => ({ name: `${row.percent}%`, label: `${row.percent}%`, value: row.readers }))} nameLabel={t("analytics.article.depth")} valueLabel={t("analytics.article.readers")} loading={loading} />
        <RankedCard id="shares" title={t("analytics.article.shares")} rows={data.shares.map((row) => ({ name: row.channel, label: row.channel, value: row.count }))} nameLabel={t("analytics.article.channel")} valueLabel={t("analytics.table.shares")} loading={loading} />
      </div>
      <ChartCard
        id="article-languages"
        title={t("analytics.overview.languages")}
        sources={["ga4"]}
        loading={loading}
        table={
          <>
            <DataTable
              caption={t("analytics.overview.languages")}
              rows={data.languages}
              rowKey={(row) => row.language}
              columns={[
                { key: "language", label: t("analytics.table.language"), cell: (row) => t(`analytics.languages.${row.language}`) },
                { key: "views", label: t("analytics.kpi.views"), numeric: true, cell: (row) => f.count(row.views) },
                { key: "users", label: t("analytics.kpi.users"), numeric: true, cell: (row) => f.count(row.users) },
                { key: "engagement", label: t("analytics.kpi.engagement"), numeric: true, cell: (row) => f.duration(row.engagementSeconds) },
              ]}
            />
            {missing.map((language) => (
              <p key={language} className="mt-3 text-sm text-muted-foreground">
                {t(`analytics.article.noVersion.${language}`)}{" "}
                <Link href={`/dashboard/articles/${data.article.articleId}/${language}`} className="inline-flex min-h-11 items-center font-semibold text-primary underline sm:min-h-0">
                  {t("analytics.article.addVersion")}
                </Link>
              </p>
            ))}
          </>
        }
      />
    </>
  );
}
