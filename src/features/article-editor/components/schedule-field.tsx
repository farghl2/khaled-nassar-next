"use client";

import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";

/** Kuwait is UTC+3 all year (no daylight saving): the picked local time is sent with +03:00. */
export const toKuwaitIso = (local: string) => `${local}:00+03:00`;

/** "When?": publish now or schedule, in Kuwait time (A-ART-03). */
export function ScheduleField({ when, at, onWhen, onAt }: { when: "now" | "later"; at: string; onWhen: (value: "now" | "later") => void; onAt: (value: string) => void }) {
  const { t } = useTranslation();
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-sm font-semibold">{t("publishing.schedule.when")}</legend>
      <div className="flex gap-2">
        {(["now", "later"] as const).map((value) => (
          <Button key={value} type="button" className="min-h-11 flex-1" variant={when === value ? "default" : "outline"} aria-pressed={when === value} onClick={() => onWhen(value)}>
            {t(`publishing.schedule.${value}`)}
          </Button>
        ))}
      </div>
      {when === "later" ? (
        <label className="flex flex-col gap-1 text-sm">
          {t("publishing.schedule.at")}
          <Input type="datetime-local" className="ltr min-h-11" dir="ltr" value={at} onChange={(e) => onAt(e.target.value)} />
        </label>
      ) : null}
    </fieldset>
  );
}
