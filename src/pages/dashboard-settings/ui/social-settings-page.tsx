"use client";

import { useTranslation } from "react-i18next";
import { Can, NoAccessScreen } from "@/features/current-actor";
import { SocialForm, useSettingsGroup } from "@/features/site-settings";
import { SettingsScreenState } from "./group-loader";

/** /dashboard/settings/social (spec 08 §8.2): accounts, WhatsApp channels and template. */
export function SocialSettingsPage() {
  return (
    <Can permission="siteSocial" fallback={<NoAccessScreen backHref="/dashboard/settings" />}>
      <SocialLoader />
    </Can>
  );
}

function SocialLoader() {
  const { t } = useTranslation();
  const { data: group, isPending, isError, refetch } = useSettingsGroup("social");
  const title = t("settings.groups.social.title");
  if (isPending) return <SettingsScreenState title={title} state="loading" onRetry={() => undefined} />;
  if (isError) return <SettingsScreenState title={title} state="error" onRetry={() => void refetch()} />;
  return <SocialForm group={group} />;
}
