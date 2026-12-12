"use client";

import { useTranslation } from "react-i18next";
import { Can, NoAccessScreen } from "@/features/current-actor";
import { GoogleForm, useGoogleConnection, useSettingsGroup } from "@/features/site-settings";
import { SettingsScreenState } from "./group-loader";

/** /dashboard/settings/integrations (spec 08 §8.2): Google Analytics and Search Console. */
export function IntegrationsSettingsPage() {
  return (
    <Can permission="siteIntegrations" fallback={<NoAccessScreen backHref="/dashboard/settings" />}>
      <IntegrationsLoader />
    </Can>
  );
}

function IntegrationsLoader() {
  const { t } = useTranslation();
  const group = useSettingsGroup("integrations");
  const connection = useGoogleConnection();
  const title = t("settings.groups.integrations.title");
  if (group.isPending || connection.isPending) return <SettingsScreenState title={title} state="loading" onRetry={() => undefined} />;
  if (group.isError || connection.isError)
    return (
      <SettingsScreenState
        title={title}
        state="error"
        onRetry={() => {
          void group.refetch();
          void connection.refetch();
        }}
      />
    );
  return <GoogleForm group={group.data} connection={connection.data} />;
}
