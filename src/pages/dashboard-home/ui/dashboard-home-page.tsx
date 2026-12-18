"use client";

import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AnalyticsHomeCard } from "@/features/analytics-reports";
import { filterNavByPermissions, useCurrentActor } from "@/features/current-actor";
import { SystemHealthCard } from "@/features/system-health";
import { PageHeader } from "@/shared/components/common/page-header";
import { Card } from "@/shared/components/ui/card";

/** Overview: a welcome, shortcuts to the pages this staff member can open, and the system status. */
export function DashboardHomePage() {
  const { t } = useTranslation();
  const { data: actor } = useCurrentActor();
  const shortcuts = filterNavByPermissions(actor).filter((item) => item.key !== "home" && item.group);
  const seesAnalytics = Boolean(actor && (actor.isOwner || actor.permissions.some((permission) => permission === "analytics" || permission === "followers")));

  return (
    <>
      <PageHeader title={t("dashboard.title")} />

      <AnalyticsHomeCard canSee={seesAnalytics} />

      {shortcuts.length > 0 ? (
        <section aria-labelledby="shortcuts-title" className="flex flex-col gap-3">
          <h2 id="shortcuts-title" className="text-sm font-bold text-muted-foreground">
            {t("dashboard.shortcuts")}
          </h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {shortcuts.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.key}>
                  <Card className="p-0 transition-colors hover:border-primary/40">
                    <Link href={item.href} className="flex min-h-16 items-center gap-3 rounded-xl px-4 py-3">
                      <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary">
                        <Icon className="size-5" aria-hidden />
                      </span>
                      <span className="min-w-0 flex-1 truncate font-semibold">{t(item.labelKey)}</span>
                      <ChevronLeft className="size-4 text-muted-foreground ltr:rotate-180" aria-hidden />
                    </Link>
                  </Card>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      <SystemHealthCard />
    </>
  );
}
