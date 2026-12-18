"use client";

import Link from "next/link";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/utils/cn";
import { useInboxCounts } from "../hooks/use-inbox";

/**
 * The inbox's tabs (spec 09 §3.5): only those the actor may see, each with its unread count. The counts
 * answer leaves out tabs the actor can't open; Messages and Requests so far (questions are phase 2).
 */
export function InboxTabs({ active, can }: { active: "messages" | "requests"; can: { messages: boolean; requests: boolean } }) {
  const { t } = useTranslation();
  const { data: counts } = useInboxCounts();
  const tabs = [
    { key: "messages" as const, href: "/dashboard/inbox/messages", label: t("inbox.tabs.messages"), count: counts?.messages },
    { key: "requests" as const, href: "/dashboard/inbox/requests", label: t("inbox.tabs.requests"), count: counts?.requests },
  ].filter((tab) => can[tab.key]);
  return (
    <nav aria-label={t("inbox.title")} className="flex gap-1 overflow-x-auto border-b border-border">
      {tabs.map((tab) => (
        <Link
          key={tab.key}
          href={tab.href}
          aria-current={tab.key === active ? "page" : undefined}
          className={cn("flex min-h-11 items-center gap-2 border-b-2 border-transparent px-3 text-sm font-semibold text-muted-foreground", tab.key === active && "border-primary text-primary")}
        >
          {tab.label}
          {tab.count ? <span className="rounded-full bg-primary px-2 text-xs text-primary-foreground">{tab.count}</span> : null}
        </Link>
      ))}
    </nav>
  );
}

/** The sidebar's unread badge on "Inbox" (spec 09 §8). */
export function InboxBadge() {
  const { t } = useTranslation();
  const { data: counts } = useInboxCounts();
  const total = (counts?.messages ?? 0) + (counts?.questions ?? 0) + (counts?.requests ?? 0);
  if (!total) return null;
  return (
    <span className="ms-auto rounded-full bg-primary px-2 text-xs font-bold text-primary-foreground" aria-label={t("inbox.unread", { count: total })}>
      {total > 99 ? "99+" : total}
    </span>
  );
}
