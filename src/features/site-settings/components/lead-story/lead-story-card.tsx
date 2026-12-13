"use client";

import { useState } from "react";
import { Pin } from "lucide-react";
import { useTranslation } from "react-i18next";
import { FormCard } from "@/shared/components/common/form-fields";
import { Button } from "@/shared/components/ui/button";
import type { LeadStoryArticleDto, LeadStoryLanguage, LeadStoryPinDto } from "@/shared/contracts/lead-story.contract";
import { useLeadStoryArticleOptions, usePinLeadStory } from "../../hooks/use-lead-story-pins";
import { PIN_DURATIONS, pinnedUntilFor, type PinDuration } from "../../lib/lead-story";
import { ChoiceChips } from "../kit/choice-chips";
import { LeadStoryArticleSearch } from "./lead-story-article-search";
import { LeadStoryCurrent } from "./lead-story-current";

interface LeadStoryCardProps {
  language: LeadStoryLanguage;
  pin: LeadStoryPinDto | null;
  /** From the editor's "Pin as lead story": start with this article chosen. */
  preselectedArticleId: string | null;
  now: number | null;
}

/** One language's lead story (spec 06 §8.2): the current pin, an article to pin, how long, and Save. */
export function LeadStoryCard({ language, pin, preselectedArticleId, now }: LeadStoryCardProps) {
  const { t } = useTranslation();
  const [chosen, setChosen] = useState<LeadStoryArticleDto | null>(null);
  const [duration, setDuration] = useState<PinDuration>("24h");
  const save = usePinLeadStory(language);
  const preselected = usePreselectedArticle(language, preselectedArticleId);
  const selected = chosen ?? preselected.article;
  const title = t(`settings.navigation.leadLanguage.${language}`);

  return (
    <section aria-label={title} id={`lead-story-${language}`}>
      <FormCard title={title} icon={<Pin className="size-4 text-primary" aria-hidden />}>
        <LeadStoryCurrent language={language} pin={pin} now={now} />
        {preselected.missing ? (
          <p role="alert" className="rounded-md bg-warning-soft px-3 py-2 text-sm text-warning sm:col-span-2">
            {t("settings.leadStory.preselectMissing")}
          </p>
        ) : null}
        <LeadStoryArticleSearch language={language} selected={selected} onSelect={setChosen} />
        <ChoiceChips
          id={`lead-story-duration-${language}`}
          className="sm:col-span-2"
          label={t("settings.leadStory.duration")}
          options={PIN_DURATIONS.map((value) => ({ value, label: t(`settings.leadStory.durations.${value}`) }))}
          value={duration}
          onChange={setDuration}
        />
        <div className="flex flex-col gap-2 sm:col-span-2 sm:flex-row sm:items-center">
          <Button
            type="button"
            className="min-h-11"
            disabled={!selected || save.isPending}
            onClick={() => selected && save.mutate({ articleId: selected.articleId, pinnedUntil: pinnedUntilFor(duration, new Date()) })}
          >
            <Pin className="size-4" aria-hidden />
            {save.isPending ? t("settings.leadStory.saving") : t("settings.leadStory.save")}
          </Button>
          <span className="text-sm text-muted-foreground" aria-live="polite">
            {selected ? t("settings.leadStory.chosen", { title: selected.title }) : t("settings.leadStory.chooseFirst")}
          </span>
        </div>
      </FormCard>
    </section>
  );
}

/** The editor's article, if it is published in this language; `missing` when it isn't. */
function usePreselectedArticle(language: LeadStoryLanguage, articleId: string | null): { article: LeadStoryArticleDto | null; missing: boolean } {
  const { data } = useLeadStoryArticleOptions(language, "", articleId, articleId !== null);
  if (!articleId || !data) return { article: null, missing: false };
  return { article: data[0] ?? null, missing: data.length === 0 };
}
