"use client";

import { ShieldQuestion } from "lucide-react";
import { useState, useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import type { SettingsGroupDto } from "@/shared/contracts/site-settings.contract";
import { AI_CRAWLERS } from "@/shared/vocabulary/ai-crawlers";
import { useSaveSettingsGroup } from "../../hooks/use-site-settings";

/** Remembered on the device: "keep them blocked" matches the defaults, so that save changes nothing on the server. */
const ANSWERED_KEY = "kn-ai-training-answered";

function readAnswered(): boolean {
  try {
    return window.localStorage.getItem(ANSWERED_KEY) === "yes";
  } catch {
    return false;
  }
}

function rememberAnswered() {
  try {
    window.localStorage.setItem(ANSWERED_KEY, "yes");
  } catch {
    // Storage blocked: the card stays hidden until the page is left.
  }
}

const noSubscription = () => () => {};

/**
 * The first visit's question (spec 08 §2.12): training bots are blocked until the journalist decides.
 * "Allow" saves a change; "Keep them blocked" is the default already, so the server stores nothing (a save
 * with no change writes no history). The device remembers the answer, so the card doesn't come back.
 */
export function TrainingQuestionCard({ group }: { group: SettingsGroupDto<"ai_crawlers"> }) {
  const { t } = useTranslation();
  const save = useSaveSettingsGroup("ai_crawlers");
  const answeredBefore = useSyncExternalStore(noSubscription, readAnswered, () => false);
  const [answered, setAnswered] = useState(false);
  if (answered || answeredBefore) return null;
  const answer = (allowTraining: boolean) => {
    const bots = { ...group.value.bots };
    for (const crawler of AI_CRAWLERS) if (crawler.group === "training") bots[crawler.userAgent] = allowTraining;
    save.mutate(
      { value: { ...group.value, bots }, version: group.version },
      {
        onSuccess: () => {
          rememberAnswered();
          setAnswered(true);
        },
      },
    );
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
