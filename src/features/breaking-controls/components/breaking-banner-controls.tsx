"use client";

import { useState } from "react";
import { Clock, EyeOff } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import type { BreakingAlertDto } from "@/shared/contracts/breaking.contract";
import { useChangeBreaking, useHideBreaking } from "../hooks/use-breaking";
import { useMinuteClock } from "../hooks/use-minute-clock";
import { timeLeft } from "../lib/breaking-time";
import { DurationChips } from "./duration-chips";

/**
 * The controls of a banner that is on (spec 06 §8.1): time left, "keep it for" chips counted from now, and
 * "Hide now" with an in-page confirmation (A-FORM-01: no dialog for a confirmation in a card).
 */
export function BreakingBannerControls({ alert }: { alert: BreakingAlertDto }) {
  const { t } = useTranslation();
  const now = useMinuteClock();
  const [confirming, setConfirming] = useState(false);
  const change = useChangeBreaking(alert.id);
  const hide = useHideBreaking(alert.id);
  const left = now !== null ? timeLeft(alert.endsAt, now) : null;

  return (
    <div className="flex flex-col gap-3">
      <p className="flex items-center gap-1.5 text-sm text-muted-foreground" aria-live="polite">
        <Clock className="size-4" aria-hidden />
        {left ? t("breaking.controls.endsIn", { time: t(`breaking.controls.left.${left.unit}`, { count: left.count }) }) : null}
      </p>
      <DurationChips id={`breaking-keep-${alert.id}`} label={t("breaking.controls.keepFor")} value={null} disabled={change.isPending} onChange={(hours) => change.mutate({ durationHours: hours })} />
      {confirming ? (
        <div role="alertdialog" aria-labelledby={`hide-breaking-${alert.id}`} className="flex flex-col gap-3 rounded-md border border-destructive bg-destructive-soft p-3">
          <p id={`hide-breaking-${alert.id}`} className="text-sm font-semibold">
            {t("breaking.controls.hideConfirm")}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="destructive" className="min-h-11" disabled={hide.isPending} onClick={() => hide.mutate(undefined, { onSuccess: () => setConfirming(false) })}>
              {t("breaking.controls.hideYes")}
            </Button>
            <Button type="button" variant="outline" className="min-h-11" onClick={() => setConfirming(false)}>
              {t("breaking.controls.hideNo")}
            </Button>
          </div>
        </div>
      ) : (
        <Button type="button" variant="outline" className="min-h-11 w-fit" onClick={() => setConfirming(true)}>
          <EyeOff className="size-4" aria-hidden />
          {t("breaking.controls.hide")}
        </Button>
      )}
    </div>
  );
}
