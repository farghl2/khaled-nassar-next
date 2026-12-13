"use client";

import { useState } from "react";
import { Sunrise } from "lucide-react";
import { useTranslation } from "react-i18next";
import { FormCard } from "@/shared/components/common/form-fields";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { briefSettingsValueContract, type SettingsGroupDto } from "@/shared/contracts/site-settings.contract";
import { useSettingsForm } from "../../hooks/use-settings-form";
import { clientFieldErrors, useSettingsFieldErrors, type SettingsFieldReason } from "../../hooks/use-settings-field-errors";
import { SettingsFormPage } from "../kit/settings-form-page";

/**
 * The daily brief's settings (spec 06 §2.11, §8.2): the usual time a brief goes out, Kuwait time. Each
 * brief starts with it and the journalist can change the time on that brief.
 */
export function BriefSettingsForm({ group }: { group: SettingsGroupDto<"brief"> }) {
  const { t } = useTranslation();
  const form = useSettingsForm(group);
  const { values, set } = form;
  const [clientErrors, setClientErrors] = useState<Record<string, SettingsFieldReason>>({});
  const errors = useSettingsFieldErrors(form.error, clientErrors);

  const checked = {
    ...form,
    submit: (onSaved?: () => void) => {
      const parsed = briefSettingsValueContract.safeParse(values);
      const found = parsed.success ? {} : clientFieldErrors(parsed.error.issues);
      setClientErrors(found);
      if (Object.keys(found).length === 0) form.submit(onSaved);
    },
  };

  return (
    <SettingsFormPage title={t("settings.groups.brief.title")} form={checked}>
      <FormCard title={t("settings.brief.cards.time")} icon={<Sunrise className="size-4 text-primary" aria-hidden />}>
        <div id="field-usualTime" tabIndex={-1} className="flex scroll-mt-28 flex-col gap-1.5 rounded-lg outline-none sm:col-span-2">
          <Label htmlFor="brief-usual-time">{t("settings.brief.usualTime")}</Label>
          <Input
            id="brief-usual-time"
            type="time"
            dir="ltr"
            className="min-h-11 w-40"
            value={values.usualTime}
            aria-invalid={Boolean(errors.usualTime)}
            aria-describedby="brief-usual-time-note"
            onChange={(event) => set("usualTime")(event.target.value)}
          />
          <p id="brief-usual-time-note" className={`text-sm ${errors.usualTime ? "text-destructive" : "text-muted-foreground"}`}>
            {errors.usualTime ?? `${t("settings.brief.kuwaitTime")} · ${t("settings.brief.note")}`}
          </p>
        </div>
      </FormCard>
    </SettingsFormPage>
  );
}
