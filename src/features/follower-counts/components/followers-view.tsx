"use client";

import Link from "next/link";
import { BellRing, Pencil, Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { ChartCard } from "@/shared/components/charts/chart-card";
import { DataTable } from "@/shared/components/charts/data-table";
import { TimeSeriesChart } from "@/shared/components/charts/series-charts";
import { Button } from "@/shared/components/ui/button";
import type { ReportQueryDto } from "@/shared/contracts/analytics.contract";
import { formatCount } from "@/shared/lib/format-number";
import { FOLLOWER_PLATFORMS } from "@/shared/vocabulary/analytics";
import { useFollowerCounts } from "../hooks/use-follower-counts";

/** /dashboard/analytics/followers (A-STATS-12): the newest count per platform, the history, and the weekly reminder. */
export function FollowersView({ canEdit, query }: { canEdit: boolean; query: ReportQueryDto }) {
  const { t, i18n } = useTranslation();
  const { data: report, isPending } = useFollowerCounts(query);
  const data = report?.data;
  const count = (value: number) => formatCount(value, i18n.language);
  const days = [...new Set((data?.rows ?? []).map((row) => row.recordedOn))].sort();
  const platforms = FOLLOWER_PLATFORMS.filter((platform) => data?.rows.some((row) => row.platform === platform));
  const series = days.map((day) => ({ day, ...Object.fromEntries(platforms.map((platform) => [platform, data?.rows.find((row) => row.recordedOn === day && row.platform === platform)?.followers ?? null])) }));
  const config = Object.fromEntries(platforms.map((platform, index) => [platform, { label: t(`followers.platforms.${platform}`), color: `var(--chart-${(index % 5) + 1})` }]));
  return (
    <div className="flex flex-col gap-4">
      {data?.reminderDue ? (
        <p role="status" className="flex flex-wrap items-center gap-2 rounded-xl border border-warning/40 bg-warning-soft p-3 text-sm">
          <BellRing className="size-4 text-warning" aria-hidden />
          {t("followers.reminder")}
        </p>
      ) : null}
      {canEdit ? (
        <Button asChild className="min-h-11 w-fit sm:min-h-9">
          <Link href="/dashboard/analytics/followers/new">
            <Plus className="size-4" aria-hidden />
            {t("followers.add")}
          </Link>
        </Button>
      ) : null}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {(data?.latest ?? []).map((row) => (
          <div key={row.platform} className="rounded-xl border border-border bg-card p-4">
            <p className="text-xs font-semibold text-muted-foreground">{t(`followers.platforms.${row.platform}`)}</p>
            <p className="text-2xl font-bold tabular-nums">{count(row.followers)}</p>
            <p className="text-xs text-muted-foreground">{t("followers.asOf", { day: row.recordedOn })}</p>
          </div>
        ))}
      </div>
      <ChartCard
        id="followers"
        title={t("followers.history")}
        sources={["manual"]}
        loading={isPending}
        empty={!data?.rows.length}
        chart={<TimeSeriesChart rows={series} config={config} xKey="day" />}
        table={
          <DataTable
            caption={t("followers.history")}
            rows={data?.rows ?? []}
            rowKey={(row) => row.id}
            columns={[
              { key: "day", label: t("followers.fields.recordedOn"), cell: (row) => <span dir="ltr">{row.recordedOn}</span> },
              { key: "platform", label: t("followers.fields.platform"), cell: (row) => t(`followers.platforms.${row.platform}`) },
              { key: "followers", label: t("followers.fields.followers"), numeric: true, cell: (row) => count(row.followers) },
              ...(canEdit
                ? [{ key: "edit", label: t("followers.actions"), cell: (row: { id: string }) => <Link href={`/dashboard/analytics/followers/${row.id}/edit`} aria-label={t("followers.edit")} className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md hover:bg-muted sm:min-h-9 sm:min-w-9"><Pencil className="size-4" aria-hidden /></Link> }]
                : []),
            ]}
          />
        }
      />
    </div>
  );
}
