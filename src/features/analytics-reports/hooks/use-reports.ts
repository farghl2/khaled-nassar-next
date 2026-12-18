"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { queryKeys } from "@/shared/api/query-keys";
import type { ContentQueryDto, ReportQueryDto } from "@/shared/contracts/analytics.contract";
import { analyticsService, type ReportName } from "../services/analytics.service";

/** One report for the toolbar's query; the old numbers stay on screen while new ones load. */
export function useReport<Name extends ReportName>(report: Name, query: ReportQueryDto | ContentQueryDto, enabled = true) {
  return useQuery({
    queryKey: queryKeys.analytics.report(report, query),
    queryFn: () => analyticsService.report(report, query),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useArticleReport(articleId: string, query: ReportQueryDto, enabled = true) {
  return useQuery({ queryKey: queryKeys.analytics.article(articleId, query), queryFn: () => analyticsService.article(articleId, query), enabled, retry: false });
}

/** Real time refreshes every minute while the tab is visible (spec 11 §8). */
export function useRealtime(language: string) {
  return useQuery({ queryKey: queryKeys.analytics.realtime(language), queryFn: () => analyticsService.realtime(language), refetchInterval: 60_000, refetchIntervalInBackground: false });
}

export function useAnalyticsHomeCard(enabled = true) {
  return useQuery({ queryKey: queryKeys.analytics.homeCard(), queryFn: () => analyticsService.homeCard(), enabled, meta: { silent: true } });
}
