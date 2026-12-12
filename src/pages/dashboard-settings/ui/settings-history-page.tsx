"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { NoAccessScreen, useCurrentActor } from "@/features/current-actor";
import { hasAnySitePermission, SettingsHistory } from "@/features/site-settings";
import { PageHeader } from "@/shared/components/common/page-header";

/** /dashboard/settings/history (spec 08 §8.2): only the groups the actor can edit. */
export function SettingsHistoryPage() {
  const { t } = useTranslation();
  const { data: actor } = useCurrentActor();
  if (!actor) return null;
  if (!hasAnySitePermission(actor)) return <NoAccessScreen />;
  return (
    <div className="flex w-full flex-col gap-4">
      <PageHeader title={t("settings.groups.history.title")} />
      <Link href="/dashboard/settings" className="inline-flex min-h-11 w-fit items-center gap-1 rounded-md text-sm font-semibold text-muted-foreground hover:text-foreground">
        <ChevronRight className="size-4 ltr:rotate-180" aria-hidden />
        {t("settings.hub.title")}
      </Link>
      <SettingsHistory canEditPages={actor.isOwner || actor.permissions.includes("sitePages")} />
    </div>
  );
}
