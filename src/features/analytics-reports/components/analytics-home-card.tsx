"use client";

import Link from "next/link";
import { BellRing, ChartColumn, ChevronLeft } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { formatCount } from "@/shared/lib/format-number";
import { useAnalyticsHomeCard } from "../hooks/use-reports";

/**
 * The dashboard home's analytics card (spec 11 §8): last 7 days' readers, views and weekly returning
 * readers, and the follower reminder. Hidden for staff without `analytics` or `followers`.
 */
export function AnalyticsHomeCard({ canSee }: { canSee: boolean }) {
  const { t, i18n } = useTranslation();
  const { data: card, isPending } = useAnalyticsHomeCard(canSee);
  if (!canSee) return null;
  const data = card?.data;
  const numbers = data && data.users !== null ? [{ label: t("analytics.kpi.users"), value: data.users }, { label: t("analytics.kpi.views"), value: data.views }, { label: t("analytics.kpi.weeklyReturning"), value: data.weeklyReturning }] : [];
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
        <CardTitle className="flex items-center gap-2 text-base">
          <ChartColumn className="size-4 text-primary" aria-hidden />
          {t("analytics.home.title")}
        </CardTitle>
        <Link href="/dashboard/analytics" className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary">
          {t("analytics.home.open")}
          <ChevronLeft className="size-4 ltr:rotate-180" aria-hidden />
        </Link>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {isPending ? <Skeleton className="h-16 w-full" /> : null}
        {numbers.length ? (
          <dl className="grid grid-cols-3 gap-3">
            {numbers.map((item) => (
              <div key={item.label}>
                <dt className="text-xs text-muted-foreground">{item.label}</dt>
                <dd className="text-xl font-bold tabular-nums">{item.value === null ? "—" : formatCount(item.value, i18n.language)}</dd>
              </div>
            ))}
          </dl>
        ) : !isPending && data?.users === null && card?.sources.length ? (
          <p className="text-sm text-muted-foreground">{t("analytics.home.unavailable")}</p>
        ) : null}
        {data?.followerReminderDue ? (
          <Link href="/dashboard/analytics/followers/new" className="flex min-h-11 items-center gap-2 rounded-lg bg-warning-soft px-3 text-sm font-semibold">
            <BellRing className="size-4 text-warning" aria-hidden />
            {t("followers.reminder")}
          </Link>
        ) : null}
      </CardContent>
    </Card>
  );
}
