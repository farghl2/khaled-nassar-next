"use client";

import { useTranslation } from "react-i18next";
import { Can, NoAccessScreen } from "@/features/current-actor";
import { AiCrawlersForm, useSettingsGroup } from "@/features/site-settings";
import { SettingsScreenState } from "./group-loader";

/** /dashboard/settings/ai-crawlers (spec 08 §8.2): the crawler policy, robots.txt preview and the check. */
export function AiCrawlersSettingsPage() {
  return (
    <Can permission="siteAi" fallback={<NoAccessScreen backHref="/dashboard/settings" />}>
      <AiCrawlersLoader />
    </Can>
  );
}

function AiCrawlersLoader() {
  const { t } = useTranslation();
  const { data: group, isPending, isError, refetch } = useSettingsGroup("ai_crawlers");
  const title = t("settings.groups.ai_crawlers.title");
  if (isPending) return <SettingsScreenState title={title} state="loading" onRetry={() => undefined} />;
  if (isError) return <SettingsScreenState title={title} state="error" onRetry={() => void refetch()} />;
  return <AiCrawlersForm group={group} />;
}
