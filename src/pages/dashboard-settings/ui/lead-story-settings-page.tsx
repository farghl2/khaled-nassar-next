"use client";

import { useTranslation } from "react-i18next";
import { Can, NoAccessScreen } from "@/features/current-actor";
import { LeadStoryScreen, useLeadStories } from "@/features/site-settings";
import { SettingsScreenState } from "./group-loader";

/** /dashboard/settings/navigation/lead-story (spec 06 §8.2): pin the home page's lead story per language. */
export function LeadStorySettingsPage() {
  return (
    <Can permission="siteNav" fallback={<NoAccessScreen backHref="/dashboard/settings/navigation" />}>
      <LeadStoryLoader />
    </Can>
  );
}

function LeadStoryLoader() {
  const { t } = useTranslation();
  const { data: pins, isPending, isError, refetch } = useLeadStories();
  const title = t("settings.leadStory.title");
  if (isPending) return <SettingsScreenState title={title} state="loading" onRetry={() => undefined} />;
  if (isError) return <SettingsScreenState title={title} state="error" onRetry={() => void refetch()} />;
  return <LeadStoryScreen pins={pins} />;
}
