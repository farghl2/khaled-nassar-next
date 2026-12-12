"use client";

import { useTranslation } from "react-i18next";
import { Can, NoAccessScreen, useCurrentActor } from "@/features/current-actor";
import { AboutForm, useSettingsGroup, type AboutAccount } from "@/features/site-settings";
import { SOCIAL_NETWORKS } from "@/shared/vocabulary/social-accounts";
import { SettingsScreenState } from "./group-loader";
import { renderArticlePicker, renderImagePicker } from "./slots";

/** /dashboard/settings/about (spec 08 §8.2): the About page settings with a phone and desktop preview. */
export function AboutSettingsPage() {
  return (
    <Can permission="siteAbout" fallback={<NoAccessScreen backHref="/dashboard/settings" />}>
      <AboutLoader />
    </Can>
  );
}

function AboutLoader() {
  const { t } = useTranslation();
  const { data: actor } = useCurrentActor();
  const may = (permission: "siteSocial" | "siteIdentity") => Boolean(actor && (actor.isOwner || actor.permissions.includes(permission)));
  const about = useSettingsGroup("about");
  // The accounts and the opinion statement belong to other groups; a staff member without them still edits About.
  const social = useSettingsGroup("social", { enabled: may("siteSocial") });
  const identity = useSettingsGroup("identity", { enabled: may("siteIdentity") });
  const title = t("settings.groups.about.title");
  if (about.isPending) return <SettingsScreenState title={title} state="loading" onRetry={() => undefined} />;
  if (about.isError) return <SettingsScreenState title={title} state="error" onRetry={() => void about.refetch()} />;
  const accounts: AboutAccount[] | null = social.data ? SOCIAL_NETWORKS.map((key) => ({ key, ...social.data.value.accounts[key] })).filter((account) => account.url !== "") : null;
  return <AboutForm group={about.data} accounts={accounts} opinionStatement={identity.data?.value.opinionStatement.ar ?? ""} renderImagePicker={renderImagePicker} renderArticlePicker={renderArticlePicker} />;
}
