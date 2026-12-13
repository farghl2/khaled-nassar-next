"use client";

import Link from "next/link";
import { Pin } from "lucide-react";
import { useTranslation } from "react-i18next";
import { FormCard } from "@/shared/components/common/form-fields";
import type { LeadStoryLanguage, LeadStoryPinDto } from "@/shared/contracts/lead-story.contract";

const LANGUAGES: readonly LeadStoryLanguage[] = ["ar", "en"];
const LEAD_STORY_SCREEN = "/dashboard/settings/navigation/lead-story";

/**
 * "Lead story now" on the Navigation screen (spec 08 §8.1): what leads the home page in each language, and
 * "Change", which opens spec 06's lead-story page. Pins are content, so they are not part of this form.
 */
export function LeadStorySummary({ pins }: { pins: readonly LeadStoryPinDto[] }) {
  const { t } = useTranslation();
  return (
    <FormCard title={t("settings.navigation.cards.lead")} icon={<Pin className="size-4 text-primary" aria-hidden />}>
      <ul className="flex flex-col gap-2 sm:col-span-2">
        {LANGUAGES.map((language) => {
          const pin = pins.find((candidate) => candidate.language === language);
          const pinnedTitle = pin?.inEffect ? (pin.article?.title ?? null) : null;
          return (
            <li key={language} className="flex flex-col rounded-lg border border-border p-3">
              <span className="text-xs font-semibold text-muted-foreground">{t(`settings.navigation.leadLanguage.${language}`)}</span>
              {pinnedTitle ? (
                <span lang={language} dir={language === "ar" ? "rtl" : "ltr"} className="font-medium">
                  {pinnedTitle}
                </span>
              ) : (
                <span className="text-sm text-muted-foreground">{t("settings.leadStory.none")}</span>
              )}
            </li>
          );
        })}
      </ul>
      <Link
        href={LEAD_STORY_SCREEN}
        className="inline-flex min-h-11 w-fit items-center gap-2 rounded-md border border-border px-4 text-sm font-semibold text-primary hover:bg-muted"
      >
        <Pin className="size-4" aria-hidden />
        {t("settings.navigation.leadChange")}
      </Link>
    </FormCard>
  );
}
