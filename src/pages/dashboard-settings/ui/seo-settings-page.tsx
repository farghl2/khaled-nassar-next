"use client";

import { useTranslation } from "react-i18next";
import { Can, NoAccessScreen } from "@/features/current-actor";
import { RedirectsTable, SeoForm, useSettingsGroup } from "@/features/site-settings";
import { SettingsScreenState } from "./group-loader";
import { renderImagePicker } from "./slots";

/** /dashboard/settings/seo (spec 08 §8.2): search settings, sitemaps, hide from search. */
export function SeoSettingsPage() {
  return (
    <Can permission="siteSeo" fallback={<NoAccessScreen backHref="/dashboard/settings" />}>
      <SeoLoader />
    </Can>
  );
}

function SeoLoader() {
  const { t } = useTranslation();
  const { data: group, isPending, isError, refetch } = useSettingsGroup("seo");
  const title = t("settings.groups.seo.title");
  if (isPending) return <SettingsScreenState title={title} state="loading" onRetry={() => undefined} />;
  if (isError) return <SettingsScreenState title={title} state="error" onRetry={() => void refetch()} />;
  return <SeoForm group={group} renderImagePicker={renderImagePicker} />;
}

/** /dashboard/settings/seo/redirects (spec 08 §8.2). */
export function RedirectsSettingsPage() {
  return (
    <Can permission="siteSeo" fallback={<NoAccessScreen backHref="/dashboard/settings" />}>
      <RedirectsTable />
    </Can>
  );
}
