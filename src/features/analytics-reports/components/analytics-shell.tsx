"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/utils/cn";
import { ReportToolbar } from "./report-toolbar";

export const ANALYTICS_TABS = [
  { key: "overview", href: "/dashboard/analytics" },
  { key: "traffic", href: "/dashboard/analytics/traffic" },
  { key: "audience", href: "/dashboard/analytics/audience" },
  { key: "content", href: "/dashboard/analytics/content" },
  { key: "compare", href: "/dashboard/analytics/compare" },
  { key: "actions", href: "/dashboard/analytics/actions" },
  { key: "publishing", href: "/dashboard/analytics/publishing" },
  { key: "search", href: "/dashboard/analytics/search" },
  { key: "realtime", href: "/dashboard/analytics/realtime" },
  { key: "ai", href: "/dashboard/analytics/ai" },
  { key: "followers", href: "/dashboard/analytics/followers" },
] as const;
export type AnalyticsTab = (typeof ANALYTICS_TABS)[number]["key"];

/** Tabs keep the toolbar's period when moving between reports; the table switches don't travel. */
function useCarriedQuery() {
  const params = useSearchParams();
  const kept = new URLSearchParams();
  for (const key of ["range", "from", "to", "compare", "language"]) {
    const value = params?.get(key);
    if (value) kept.set(key, value);
  }
  const text = kept.toString();
  return text ? `?${text}` : "";
}

/** The analytics area (spec 11 §8): tabs that scroll sideways on phones, the toolbar, then the report. */
export function AnalyticsShell({ tab, toolbar = true, children }: { tab: AnalyticsTab; toolbar?: boolean; children: ReactNode }) {
  const { t } = useTranslation();
  const path = usePathname();
  const carried = useCarriedQuery();
  return (
    <div className="flex w-full min-w-0 flex-col gap-4">
      <nav aria-label={t("analytics.tabsLabel")} className="-mx-1 max-w-full overflow-x-auto px-1">
        <ul className="flex w-max gap-1 border-b border-border">
          {ANALYTICS_TABS.map((item) => {
            const current = item.key === tab || path === item.href;
            return (
              <li key={item.key}>
                <Link
                  href={`${item.href}${item.key === "realtime" || item.key === "followers" ? "" : carried}`}
                  aria-current={current ? "page" : undefined}
                  className={cn("inline-flex min-h-11 items-center border-b-2 px-3 text-sm font-semibold whitespace-nowrap", current ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground")}
                >
                  {t(`analytics.tabs.${item.key}`)}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      {toolbar ? <ReportToolbar /> : null}
      {children}
    </div>
  );
}
