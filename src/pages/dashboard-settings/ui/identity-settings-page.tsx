"use client";

import { RotateCw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Can, NoAccessScreen } from "@/features/current-actor";
import { IdentityForm, useSettingsGroup } from "@/features/site-settings";
import { PageHeader } from "@/shared/components/common/page-header";
import { Button } from "@/shared/components/ui/button";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { renderImagePicker } from "./slots";

/** /dashboard/settings/identity (spec 08 §8.2). */
export function IdentitySettingsPage() {
  return (
    <Can permission="siteIdentity" fallback={<NoAccessScreen backHref="/dashboard/settings" />}>
      <IdentityLoader />
    </Can>
  );
}

function IdentityLoader() {
  const { t } = useTranslation();
  const { data: group, isPending, isError, refetch } = useSettingsGroup("identity");
  if (isPending)
    return (
      <div className="flex w-full flex-col gap-4" aria-busy="true">
        <PageHeader title={t("settings.groups.identity.title")} />
        <Skeleton className="h-48 w-full rounded-xl" />
        <Skeleton className="h-72 w-full rounded-xl" />
      </div>
    );
  if (isError)
    return (
      <div className="flex flex-col items-start gap-3 rounded-lg border border-border bg-card p-6">
        <PageHeader title={t("settings.groups.identity.title")} />
        <p>{t("settings.errors.generic")}</p>
        <Button variant="outline" className="min-h-11" onClick={() => void refetch()}>
          <RotateCw className="size-4" aria-hidden />
          {t("settings.retry")}
        </Button>
      </div>
    );
  return <IdentityForm group={group} renderImagePicker={renderImagePicker} />;
}
