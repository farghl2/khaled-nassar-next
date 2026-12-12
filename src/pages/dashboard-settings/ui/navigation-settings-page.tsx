"use client";

import { useTranslation } from "react-i18next";
import { Can, NoAccessScreen } from "@/features/current-actor";
import { useSections } from "@/features/sections";
import { NavigationForm, useLeadStories, useSettingsGroup } from "@/features/site-settings";
import { SettingsScreenState } from "./group-loader";

/** /dashboard/settings/navigation (spec 08 §8.2): the menu and the home page blocks. */
export function NavigationSettingsPage() {
  return (
    <Can permission="siteNav" fallback={<NoAccessScreen backHref="/dashboard/settings" />}>
      <NavigationLoader />
    </Can>
  );
}

function NavigationLoader() {
  const { t } = useTranslation();
  const menu = useSettingsGroup("menu");
  const home = useSettingsGroup("home");
  const sections = useSections();
  const leadStories = useLeadStories();
  const title = t("settings.groups.navigation.title");
  if (menu.isPending || home.isPending || sections.isPending) return <SettingsScreenState title={title} state="loading" onRetry={() => undefined} />;
  if (menu.isError || home.isError || sections.isError)
    return (
      <SettingsScreenState
        title={title}
        state="error"
        onRetry={() => {
          void menu.refetch();
          void home.refetch();
          void sections.refetch();
        }}
      />
    );
  const options = sections.data.map((section) => ({ id: section.id, nameAr: section.nameAr, nameEn: section.nameEn }));
  return <NavigationForm menu={menu.data} home={home.data} sections={options} leadStories={leadStories.data ?? []} />;
}
