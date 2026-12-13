"use client";

import { useTranslation } from "react-i18next";
import { PageHeader } from "@/shared/components/common/page-header";
import type { LeadStoryLanguage, LeadStoryPinDto } from "@/shared/contracts/lead-story.contract";
import { useLeadStoryPreselect } from "../../hooks/use-lead-story-pins";
import { useMinuteClock } from "../../hooks/use-minute-clock";
import { LeadStoryCard } from "./lead-story-card";

const LANGUAGES: readonly LeadStoryLanguage[] = ["ar", "en"];
export const NAVIGATION_SCREEN = "/dashboard/settings/navigation";

/**
 * /dashboard/settings/navigation/lead-story (spec 06 §2.12, §8.2): one card per language. Pins are content,
 * not settings: each card saves on its own, with no settings history and no unsaved-changes prompt.
 */
export function LeadStoryScreen({ pins }: { pins: readonly LeadStoryPinDto[] }) {
  const { t } = useTranslation();
  const preselect = useLeadStoryPreselect();
  const now = useMinuteClock();
  return (
    <div className="flex w-full flex-col gap-4">
      <PageHeader title={t("settings.leadStory.title")} back={{ href: NAVIGATION_SCREEN, label: t("settings.groups.navigation.title") }} />
      <p className="text-sm text-muted-foreground">{t("settings.leadStory.intro")}</p>
      {LANGUAGES.map((language) => (
        <LeadStoryCard
          key={language}
          language={language}
          pin={pins.find((pin) => pin.language === language) ?? null}
          preselectedArticleId={preselect?.language === language ? preselect.articleId : null}
          now={now}
        />
      ))}
    </div>
  );
}
