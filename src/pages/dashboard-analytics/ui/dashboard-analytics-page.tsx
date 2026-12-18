"use client";

import { useParams } from "next/navigation";
import type { ComponentType } from "react";
import { useTranslation } from "react-i18next";
import {
  ActionsView,
  AiTrafficView,
  AnalyticsShell,
  ArticleReportView,
  AudienceView,
  CompareView,
  ContentView,
  OverviewView,
  PublishingView,
  RealtimeView,
  SearchView,
  TrafficView,
  type AnalyticsTab,
} from "@/features/analytics-reports";
import { Can, NoAccessScreen, useCurrentActor } from "@/features/current-actor";
import { PageHeader } from "@/shared/components/common/page-header";

type ReportTab = Exclude<AnalyticsTab, "followers" | "realtime">;
const VIEWS: Record<ReportTab, ComponentType<{ canExport: boolean }>> = {
  overview: OverviewView,
  traffic: TrafficView,
  audience: AudienceView,
  content: ContentView,
  compare: CompareView,
  actions: ActionsView,
  publishing: PublishingView,
  search: SearchView,
  ai: AiTrafficView,
};

function useCanExport(): boolean {
  const { data: actor } = useCurrentActor();
  return Boolean(actor && (actor.isOwner || actor.permissions.includes("export")));
}

/** One analytics report tab (spec 11 §8): needs `analytics`; the CSV links need `export`. */
function ReportPage({ tab }: { tab: ReportTab }) {
  const { t } = useTranslation();
  const View = VIEWS[tab];
  const canExport = useCanExport();
  return (
    <Can permission="analytics" fallback={<NoAccessScreen />}>
      <PageHeader title={t("analytics.title")} />
      <AnalyticsShell tab={tab}>
        <View canExport={canExport} />
      </AnalyticsShell>
    </Can>
  );
}

export const DashboardAnalyticsOverviewPage = () => <ReportPage tab="overview" />;
export const DashboardAnalyticsTrafficPage = () => <ReportPage tab="traffic" />;
export const DashboardAnalyticsAudiencePage = () => <ReportPage tab="audience" />;
export const DashboardAnalyticsContentPage = () => <ReportPage tab="content" />;
export const DashboardAnalyticsComparePage = () => <ReportPage tab="compare" />;
export const DashboardAnalyticsActionsPage = () => <ReportPage tab="actions" />;
export const DashboardAnalyticsPublishingPage = () => <ReportPage tab="publishing" />;
export const DashboardAnalyticsSearchPage = () => <ReportPage tab="search" />;
export const DashboardAnalyticsAiPage = () => <ReportPage tab="ai" />;

/** /dashboard/analytics/realtime (A-STATS-10): no period toolbar, it is always the last 30 minutes. */
export function DashboardAnalyticsRealtimePage() {
  const { t } = useTranslation();
  return (
    <Can permission="analytics" fallback={<NoAccessScreen />}>
      <PageHeader title={t("analytics.title")} />
      <AnalyticsShell tab="realtime" toolbar={false}>
        <RealtimeView />
      </AnalyticsShell>
    </Can>
  );
}

/** /dashboard/analytics/content/[articleId] (A-STATS-07). */
export function DashboardAnalyticsArticlePage() {
  const { t } = useTranslation();
  const articleId = useParams<{ articleId: string }>()?.articleId ?? "";
  return (
    <Can permission="analytics" fallback={<NoAccessScreen />}>
      <PageHeader title={t("analytics.article.title")} back={{ href: "/dashboard/analytics/content", label: t("analytics.tabs.content") }} />
      <AnalyticsShell tab="content">
        <ArticleReportView articleId={articleId} />
      </AnalyticsShell>
    </Can>
  );
}
