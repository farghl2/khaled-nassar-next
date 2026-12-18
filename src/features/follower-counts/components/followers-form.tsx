"use client";

import { useState, type FormEvent } from "react";
import { CalendarDays, Save, Users } from "lucide-react";
import { useTranslation } from "react-i18next";
import { FormCard, TextField } from "@/shared/components/common/form-fields";
import { Button } from "@/shared/components/ui/button";
import type { SaveFollowerCountsRequestDto } from "@/shared/contracts/analytics.contract";
import { FOLLOWER_PLATFORMS, type FollowerPlatform } from "@/shared/vocabulary/analytics";
import { useSaveFollowerCounts } from "../hooks/use-follower-counts";

const kuwaitToday = () => new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString().slice(0, 10);
const MAX = 100_000_000;

/** Reads a typed count: empty is "not counted", digits only (Arabic digits too), at most 100 million. */
export function readCount(text: string): number | null | "invalid" {
  const latin = text.trim().replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660)).replace(/[,،\s]/g, "");
  if (latin === "") return null;
  if (!/^\d+$/.test(latin)) return "invalid";
  const value = Number(latin);
  return value > MAX ? "invalid" : value;
}

/** /dashboard/analytics/followers/new: one day's counts; platforms left empty aren't saved. */
export function FollowersForm() {
  const { t } = useTranslation();
  const [day, setDay] = useState(kuwaitToday);
  const [texts, setTexts] = useState<Record<FollowerPlatform, string>>(() => Object.fromEntries(FOLLOWER_PLATFORMS.map((platform) => [platform, ""])) as Record<FollowerPlatform, string>);
  const [errors, setErrors] = useState<Partial<Record<FollowerPlatform | "recordedOn" | "counts", string>>>({});
  const save = useSaveFollowerCounts();

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const next: typeof errors = {};
    const counts: SaveFollowerCountsRequestDto["counts"] = {};
    for (const platform of FOLLOWER_PLATFORMS) {
      const value = readCount(texts[platform]);
      if (value === "invalid") next[platform] = t("followers.errors.number");
      else if (value !== null) counts[platform] = value;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || day > kuwaitToday()) next.recordedOn = t("followers.errors.day");
    if (Object.keys(counts).length === 0 && Object.keys(next).length === 0) next.counts = t("followers.errors.empty");
    setErrors(next);
    if (Object.keys(next).length === 0) save.mutate({ recordedOn: day, counts });
  };

  return (
    <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
      <FormCard title={t("followers.cards.day")} icon={<CalendarDays className="size-4 text-primary" aria-hidden />}>
        <TextField id="followers-day" label={t("followers.fields.recordedOn")} value={day} onChange={setDay} error={errors.recordedOn} ltr hint={t("followers.dayHint")} />
      </FormCard>
      <FormCard title={t("followers.cards.counts")} icon={<Users className="size-4 text-primary" aria-hidden />}>
        {FOLLOWER_PLATFORMS.map((platform) => (
          <TextField key={platform} id={`followers-${platform}`} label={t(`followers.platforms.${platform}`)} value={texts[platform]} onChange={(value) => setTexts((current) => ({ ...current, [platform]: value }))} error={errors[platform]} optional ltr />
        ))}
        {errors.counts ? <p role="alert" className="text-sm font-semibold text-destructive sm:col-span-2">{errors.counts}</p> : null}
      </FormCard>
      <div data-action-bar className="fixed inset-x-0 bottom-(--dashboard-bottom-bar) z-10 border-t border-border bg-background p-3 sm:static sm:border-0 sm:bg-transparent sm:p-0">
        <Button type="submit" className="min-h-11 w-full sm:w-auto" disabled={save.isPending}>
          <Save className="size-4" aria-hidden />
          {save.isPending ? t("followers.saving") : t("followers.save")}
        </Button>
      </div>
    </form>
  );
}
