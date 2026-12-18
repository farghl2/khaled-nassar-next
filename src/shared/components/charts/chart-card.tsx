"use client";

import { ChartColumn, Download, Table2 } from "lucide-react";
import { parseAsArrayOf, parseAsString, useQueryState } from "nuqs";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Skeleton } from "@/shared/components/ui/skeleton";
import type { ReportSourceDto } from "@/shared/contracts/analytics.contract";

type Props = {
  /** Stable id: keeps this card's chart/table choice in the URL. */
  id: string;
  title: string;
  icon?: ReactNode;
  sources?: readonly ReportSourceDto["kind"][];
  asOf?: string | null;
  loading?: boolean;
  empty?: boolean;
  /** The chart; without it the card shows the table only. */
  chart?: ReactNode;
  table: ReactNode;
  /** The CSV link, for people with `export`. */
  csvHref?: string | null;
  className?: string;
};

/**
 * Every analytics chart sits in one (spec 11 §8): title, where the numbers come from, when, a switch to
 * the same numbers as a table, the CSV link, and the loading and empty states.
 */
export function ChartCard({ id, title, icon, sources = [], asOf, loading, empty, chart, table, csvHref, className }: Props) {
  const { t, i18n } = useTranslation();
  const [tables, setTables] = useQueryState("tables", parseAsArrayOf(parseAsString).withDefault([]));
  const showTable = !chart || tables.includes(id);
  const toggle = () => void setTables(showTable ? tables.filter((card) => card !== id) : [...tables, id]);
  return (
    <Card className={className}>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-2 space-y-0">
        <div className="min-w-0 space-y-1">
          <CardTitle className="flex items-center gap-2 text-base">
            {icon}
            {title}
          </CardTitle>
          <p className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
            {sources.map((source) => (
              <span key={source} className="rounded-full bg-muted px-2 py-0.5 font-semibold">
                {t(`analytics.sources.${source}`)}
              </span>
            ))}
            {asOf ? <span>{t("analytics.card.asOf", { time: new Date(asOf).toLocaleString(i18n.language === "ar" ? "ar-KW-u-nu-latn" : "en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kuwait" }) })}</span> : null}
          </p>
        </div>
        <div className="flex items-center gap-1">
          {chart ? (
            <button type="button" onClick={toggle} aria-pressed={showTable} className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground sm:min-h-9 sm:min-w-9" aria-label={showTable ? t("analytics.card.showChart") : t("analytics.card.showTable")}>
              {showTable ? <ChartColumn className="size-4" aria-hidden /> : <Table2 className="size-4" aria-hidden />}
            </button>
          ) : null}
          {csvHref ? (
            <a href={csvHref} download className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground sm:min-h-9 sm:min-w-9" aria-label={t("analytics.card.csv")}>
              <Download className="size-4" aria-hidden />
            </a>
          ) : null}
        </div>
      </CardHeader>
      <CardContent className="min-w-0">
        {loading ? <Skeleton className="h-56 w-full" /> : empty ? <p className="py-10 text-center text-sm text-muted-foreground">{t("analytics.card.empty")}</p> : showTable ? table : chart}
      </CardContent>
    </Card>
  );
}
