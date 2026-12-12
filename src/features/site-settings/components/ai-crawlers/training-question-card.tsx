"use client";

import { ShieldQuestion } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import type { SettingsGroupDto } from "@/shared/contracts/site-settings.contract";
import { AI_CRAWLERS } from "@/shared/vocabulary/ai-crawlers";
import { useSaveSettingsGroup } from "../../hooks/use-site-settings";

/**
 * The first visit's question (spec 08 §2.12): training bots are blocked until the journalist decides.
 * Either answer saves the policy, so the card doesn't come back.
 */
export function TrainingQuestionCard({ group }: { group: SettingsGroupDto<"ai_crawlers"> }) {
  const { t } = useTranslation();
  const save = useSaveSettingsGroup("ai_crawlers");
  const answer = (allowTraining: boolean) => {
    const bots = { ...group.value.bots };
    for (const crawler of AI_CRAWLERS) if (crawler.group === "training") bots[crawler.userAgent] = allowTraining;
    save.mutate({ value: { ...group.value, bots }, version: group.version });
  };
  return (
    <section aria-labelledby="training-question" className="flex flex-col gap-3 rounded-xl border-2 border-primary bg-primary-soft p-4">
      <h2 id="training-question" className="flex items-center gap-2 font-semibold">
        <ShieldQuestion className="size-5 text-primary" aria-hidden />
        {t("settings.aiCrawlers.question.title")}
      </h2>
      <p className="text-sm">{t("settings.aiCrawlers.question.body")}</p>
      <div className="flex flex-wrap gap-2">
        <Button type="button" className="min-h-11" disabled={save.isPending} onClick={() => answer(false)}>
          {t("settings.aiCrawlers.question.block")}
        </Button>
        <Button type="button" variant="outline" className="min-h-11" disabled={save.isPending} onClick={() => answer(true)}>
          {t("settings.aiCrawlers.question.allow")}
        </Button>
      </div>
    </section>
  );
}
