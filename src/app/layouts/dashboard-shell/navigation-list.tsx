"use client";

import { ExternalLink } from "lucide-react";
import { useTranslation } from "react-i18next";
import { DASHBOARD_NAV_GROUPS, type DashboardNavItem } from "@/features/current-actor";
import { NavLink } from "./nav-link";

/** Grouped links, shared by the desktop sidebar and the phone's "More" sheet. */
export function NavigationList({ items, activeKey, onNavigate }: { items: DashboardNavItem[]; activeKey?: string; onNavigate?: () => void }) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-0.5">
      {DASHBOARD_NAV_GROUPS.map((group) => {
        const inGroup = items.filter((item) => item.group === group);
        if (inGroup.length === 0) return null;
        return (
          <div key={group} className="flex flex-col gap-0.5">
            <p className="px-3 pt-3.5 pb-1 text-xs font-bold text-muted-foreground">{t(`dashboard.shell.groups.${group}`)}</p>
            {inGroup.map((item) => (
              <NavLink key={item.key} item={item} active={item.key === activeKey} onNavigate={onNavigate} />
            ))}
          </div>
        );
      })}
      <div className="mt-3 border-t border-border pt-3">
        <a
          href="/ar"
          target="_blank"
          rel="noopener"
          className="flex min-h-11 items-center gap-2.5 rounded-lg px-3 text-sm font-semibold text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <ExternalLink className="size-4.5 shrink-0" aria-hidden />
          {t("dashboard.shell.viewSite")}
        </a>
      </div>
    </div>
  );
}
