"use client";

import Link from "next/link";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/utils/cn";

/** "Works" and "Reviews" (spec 10 §8): one screen, each tab for those who may open it. */
export function WorksTabs({ active, can }: { active: "works" | "reviews"; can: { works: boolean; reviews: boolean } }) {
  const { t } = useTranslation();
  const tabs = [
    { key: "works" as const, href: "/dashboard/works", label: t("worksAdmin.tabs.works") },
    { key: "reviews" as const, href: "/dashboard/works/reviews", label: t("worksAdmin.tabs.reviews") },
  ].filter((tab) => can[tab.key]);
  return (
    <nav aria-label={t("worksAdmin.title")} className="flex gap-1 overflow-x-auto border-b border-border">
      {tabs.map((tab) => (
        <Link
          key={tab.key}
          href={tab.href}
          aria-current={tab.key === active ? "page" : undefined}
          className={cn("flex min-h-11 items-center border-b-2 border-transparent px-3 text-sm font-semibold text-muted-foreground", tab.key === active && "border-primary text-primary")}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
