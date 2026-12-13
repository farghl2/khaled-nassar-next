"use client";

import { useState } from "react";
import { Clock, Newspaper, PinOff, TriangleAlert } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import type { LeadStoryLanguage, LeadStoryPinDto } from "@/shared/contracts/lead-story.contract";
import { useRemoveLeadStoryPin } from "../../hooks/use-lead-story-pins";
import { pinStateOf, timeLeft } from "../../lib/lead-story";

interface LeadStoryCurrentProps {
  language: LeadStoryLanguage;
  pin: LeadStoryPinDto | null;
  now: number | null;
}

/** What the home page leads with now in this language, and "Remove pin" with an in-page confirmation. */
export function LeadStoryCurrent({ language, pin, now }: LeadStoryCurrentProps) {
  const { t } = useTranslation();
  const [confirming, setConfirming] = useState(false);
  const remove = useRemoveLeadStoryPin(language);
  const state = pinStateOf(pin, now);

  if (!pin || state === "none" || state === "ended")
    return (
      <p className="flex items-center gap-2 rounded-lg bg-muted px-4 py-3 text-sm sm:col-span-2">
        <Newspaper className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        {state === "ended" ? t("settings.leadStory.ended") : t("settings.leadStory.none")}
      </p>
    );

  const left = pin.pinnedUntil && now !== null ? timeLeft(pin.pinnedUntil, now) : null;
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border p-4 sm:col-span-2">
      {state === "unpublished" ? (
        <p role="alert" className="flex items-start gap-2 rounded-md bg-warning-soft px-3 py-2 text-sm text-warning">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          {t("settings.leadStory.unpublished")}
        </p>
      ) : (
        <div className="flex flex-col gap-1">
          <span className="text-xs font-semibold text-muted-foreground">{t("settings.leadStory.pinnedNow")}</span>
          <span lang={language} dir={language === "ar" ? "rtl" : "ltr"} className="font-semibold">
            {pin.article?.title}
          </span>
          <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <Clock className="size-4" aria-hidden />
            {pin.pinnedUntil === null ? t("settings.leadStory.untilRemoved") : left ? t("settings.leadStory.endsIn", { time: t(`settings.leadStory.left.${left.unit}`, { count: left.count }) }) : null}
          </span>
        </div>
      )}

      {confirming ? (
        <div role="alertdialog" aria-labelledby={`remove-pin-${language}`} className="flex flex-col gap-3 rounded-md border border-destructive bg-destructive-soft p-3">
          <p id={`remove-pin-${language}`} className="text-sm font-semibold">
            {t("settings.leadStory.removeConfirm")}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="destructive" className="min-h-11" disabled={remove.isPending} onClick={() => remove.mutate(undefined, { onSuccess: () => setConfirming(false) })}>
              {t("settings.leadStory.removeYes")}
            </Button>
            <Button type="button" variant="outline" className="min-h-11" onClick={() => setConfirming(false)}>
              {t("settings.leadStory.removeNo")}
            </Button>
          </div>
        </div>
      ) : (
        <Button type="button" variant="outline" className="min-h-11 w-fit" onClick={() => setConfirming(true)}>
          <PinOff className="size-4" aria-hidden />
          {t("settings.leadStory.remove")}
        </Button>
      )}
    </div>
  );
}
