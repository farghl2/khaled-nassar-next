"use client";

import { useTranslation } from "react-i18next";
import { Label } from "@/shared/components/ui/label";
import { Switch } from "@/shared/components/ui/switch";
import { ChoiceChips } from "./choice-chips";

export type BannerHours = 1 | 3 | 6 | 12 | 24;
export type BannerChoice = { point: boolean; hours: BannerHours };

const HOURS: readonly BannerHours[] = [1, 3, 6, 12, 24];

/** "Point the breaking banner here" with how long (shown only with `breaking`, spec 06 §2.6). */
export function BannerPointing({ value, onChange }: { value: BannerChoice; onChange: (value: BannerChoice) => void }) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-3 rounded-md border border-border p-3">
      <div className="flex min-h-11 items-center justify-between gap-3">
        <Label htmlFor="live-point-banner" className="leading-snug">
          {t("liveEditor.start.pointBanner")}
          <span className="block text-xs font-normal text-muted-foreground">{t("liveEditor.start.pointBannerHint")}</span>
        </Label>
        <Switch id="live-point-banner" checked={value.point} onCheckedChange={(point) => onChange({ ...value, point })} />
      </div>
      {value.point ? (
        <ChoiceChips id="live-banner-hours" label={t("liveEditor.start.bannerDuration")} options={HOURS.map((hours) => ({ value: hours, label: t(`breaking.durations.h${hours}`) }))} value={value.hours} onChange={(hours) => onChange({ ...value, hours })} />
      ) : null}
    </div>
  );
}
