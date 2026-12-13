"use client";

import { useTranslation } from "react-i18next";
import { BreakingHistoryList } from "./breaking-history-list";
import { BreakingLanguageCard } from "./breaking-language-card";

/** /dashboard/breaking (spec 06 §8.2): one card per language, then the history. Refetched every minute. */
export function BreakingScreen() {
  const { t } = useTranslation();
  return (
    <div className="flex w-full flex-col gap-4">
      <p className="text-sm text-muted-foreground">{t("breaking.screen.intro")}</p>
      <BreakingLanguageCard language="ar" />
      <BreakingLanguageCard language="en" />
      <BreakingHistoryList />
    </div>
  );
}
