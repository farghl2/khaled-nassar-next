"use client";

import { useTranslation } from "react-i18next";
import { NoAccessScreen, useCurrentActor } from "@/features/current-actor";
import { hasAnySitePermission, SettingsHub } from "@/features/site-settings";
import { PageHeader } from "@/shared/components/common/page-header";

/** /dashboard/settings (spec 08 §8.2): the hub, for staff with any Site permission. */
export function SettingsHubPage() {
  const { t } = useTranslation();
  const { data: actor } = useCurrentActor();
  if (!actor) return null;
  if (!hasAnySitePermission(actor)) return <NoAccessScreen />;
  return (
    <>
      <PageHeader title={t("settings.hub.title")} />
      <SettingsHub actor={actor} />
    </>
  );
}
