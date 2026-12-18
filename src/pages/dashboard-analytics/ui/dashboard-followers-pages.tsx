"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useTranslation } from "react-i18next";
import { AnalyticsShell, useReportQuery } from "@/features/analytics-reports";
import { Can, NoAccessScreen, useCurrentActor } from "@/features/current-actor";
import { FollowerEditForm, FollowersForm, FollowersView, useFollowerCount } from "@/features/follower-counts";
import { PageHeader } from "@/shared/components/common/page-header";
import { Skeleton } from "@/shared/components/ui/skeleton";

const LIST = "/dashboard/analytics/followers";

/** /dashboard/analytics/followers (A-STATS-12): seen with `analytics`, typed in with `followers`. */
export function DashboardFollowersPage() {
  const { t } = useTranslation();
  const { data: actor } = useCurrentActor();
  const { query } = useReportQuery();
  const canEdit = Boolean(actor && (actor.isOwner || actor.permissions.includes("followers")));
  return (
    <Can permission="analytics" fallback={<NoAccessScreen />}>
      <PageHeader title={t("analytics.title")} />
      <AnalyticsShell tab="followers">
        <FollowersView canEdit={canEdit} query={query} />
      </AnalyticsShell>
    </Can>
  );
}

export function DashboardFollowersNewPage() {
  const { t } = useTranslation();
  return (
    <Can permission="followers" fallback={<NoAccessScreen />}>
      <div className="flex w-full max-w-3xl flex-col gap-5">
        <PageHeader title={t("followers.newTitle")} back={{ href: LIST, label: t("analytics.tabs.followers") }} />
        <FollowersForm />
      </div>
    </Can>
  );
}

export function DashboardFollowerEditPage() {
  const { t } = useTranslation();
  const id = useParams<{ id: string }>()?.id ?? "";
  const { data: row, isPending, isError } = useFollowerCount(id);
  return (
    <Can permission="followers" fallback={<NoAccessScreen />}>
      <div className="flex w-full max-w-3xl flex-col gap-5">
        <PageHeader title={t("followers.editTitle")} back={{ href: LIST, label: t("analytics.tabs.followers") }} />
        {isPending ? <Skeleton className="h-40 w-full" /> : null}
        {isError ? (
          <p role="status" className="rounded-xl border border-border bg-card p-6 text-center">
            {t("followers.errors.notFound")}{" "}
            <Link href={LIST} className="inline-flex min-h-11 items-center font-semibold text-primary underline">{t("analytics.tabs.followers")}</Link>
          </p>
        ) : null}
        {row ? <FollowerEditForm row={row} /> : null}
      </div>
    </Can>
  );
}
