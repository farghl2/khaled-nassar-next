"use client";

import Link from "next/link";
import { useTranslation } from "react-i18next";
import type { DashboardNavItem } from "@/features/current-actor";
import { InboxBadge } from "@/features/inbox";
import { cn } from "@/shared/utils/cn";

/** A sidebar or "More" link: 44 px tall, the current page in the brand's soft colour. */
export function NavLink({ item, active, onNavigate }: { item: DashboardNavItem; active: boolean; onNavigate?: () => void }) {
  const { t } = useTranslation();
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      onClick={onNavigate}
      className={cn(
        "flex min-h-11 items-center gap-2.5 rounded-lg px-3 text-sm font-semibold text-muted-foreground transition-colors",
        "hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring",
        active && "bg-primary-soft text-primary hover:bg-primary-soft hover:text-primary",
      )}
    >
      <Icon className="size-4.5 shrink-0" aria-hidden />
      <span className="truncate">{t(item.labelKey)}</span>
      {item.badge === "inbox" ? <InboxBadge /> : null}
    </Link>
  );
}
