"use client";

import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { ChartCard } from "@/shared/components/charts/chart-card";
import { DataTable } from "@/shared/components/charts/data-table";
import { RankedBarsChart } from "@/shared/components/charts/series-charts";
import type { ReportSourceDto } from "@/shared/contracts/analytics.contract";
import { useAnalyticsFormat } from "../hooks/use-analytics-format";

/** A ranked list as bars and as a table: countries, devices, sections, bots… */
export function RankedCard({ id, title, rows, nameLabel, valueLabel, loading, sources = ["ga4"], csvHref, asOf }: { id: string; title: string; rows: readonly { name: ReactNode; label: string; value: number }[]; nameLabel: string; valueLabel: string; loading: boolean; sources?: ReportSourceDto["kind"][]; csvHref?: string | null; asOf?: string | null }) {
  const { t } = useTranslation();
  const f = useAnalyticsFormat();
  return (
    <ChartCard
      id={id}
      title={title}
      sources={sources}
      asOf={asOf ?? null}
      loading={loading}
      empty={rows.length === 0}
      csvHref={csvHref ?? null}
      chart={<RankedBarsChart rows={rows.slice(0, 10).map((row) => ({ name: row.label, value: row.value }))} config={{ value: { label: valueLabel, color: "var(--chart-1)" } }} xKey="name" />}
      table={<DataTable caption={title} rows={rows} rowKey={(row) => row.label} columns={[{ key: "name", label: nameLabel || t("analytics.table.name"), cell: (row) => row.name }, { key: "value", label: valueLabel, numeric: true, cell: (row) => f.count(row.value) }]} />}
    />
  );
}
