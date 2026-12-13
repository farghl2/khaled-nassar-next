"use client";

import { useTranslation } from "react-i18next";
import { Can, NoAccessScreen } from "@/features/current-actor";
import { BriefSettingsForm, useSettingsGroup } from "@/features/site-settings";
import { SettingsScreenState } from "./group-loader";

/** /dashboard/settings/brief (spec 06 §2.11, §8.2): the daily brief's usual time. */
export function BriefSettingsPage() {
  return (
    <Can permission="brief" fallback={<NoAccessScreen backHref="/dashboard/settings" />}>
      <BriefSettingsLoader />
    </Can>
  );
}

function BriefSettingsLoader() {
  const { t } = useTranslation();
  const { data: group, isPending, isError, refetch } = useSettingsGroup("brief");
  const title = t("settings.groups.brief.title");
  if (isPending) return <SettingsScreenState title={title} state="loading" onRetry={() => undefined} />;
  if (isError) return <SettingsScreenState title={title} state="error" onRetry={() => void refetch()} />;
  return <BriefSettingsForm group={group} />;
}
