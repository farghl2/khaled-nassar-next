"use client";

import { useState } from "react";
import { BarChart3 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { FormCard } from "@/shared/components/common/form-fields";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import type { GoogleConnectionDto } from "@/shared/contracts/google-connection.contract";
import { integrationsValueContract, type SettingsGroupDto } from "@/shared/contracts/site-settings.contract";
import { useSettingsForm } from "../../hooks/use-settings-form";
import { clientFieldErrors, useSettingsFieldErrors, type SettingsFieldReason } from "../../hooks/use-settings-field-errors";
import { SettingsFormPage } from "../kit/settings-form-page";
import { ConnectionStatus } from "./connection-status";
import { GoogleKeyCard } from "./google-key-card";
import { GoogleTestCard } from "./google-test-card";
import { RemoveKeyCard } from "./remove-key-card";

const ID_FIELDS = [
  { field: "measurementId", step: 1, placeholder: "G-ABC123XYZ" },
  { field: "propertyId", step: 2, placeholder: "412345678" },
  { field: "searchConsoleSite", step: 3, placeholder: "sc-domain:example.com" },
] as const;

/**
 * Connect Google Analytics and Search Console (F-J15, A-SET-02, spec 08 §8.1): the three ids (steps 1 to 3)
 * are a settings group; the key (step 4), the test and removal act at once and never enter the history.
 */
export function GoogleForm({ group, connection }: { group: SettingsGroupDto<"integrations">; connection: GoogleConnectionDto }) {
  const { t } = useTranslation();
  const form = useSettingsForm(group);
  const { values, set } = form;
  const [clientErrors, setClientErrors] = useState<Record<string, SettingsFieldReason>>({});
  const errors = useSettingsFieldErrors(form.error, clientErrors);

  const checked = {
    ...form,
    submit: (onSaved?: () => void) => {
      const parsed = integrationsValueContract.safeParse(values);
      const found = parsed.success ? {} : clientFieldErrors(parsed.error.issues);
      setClientErrors(found);
      if (Object.keys(found).length === 0) form.submit(onSaved);
    },
  };

  return (
    <SettingsFormPage title={t("settings.groups.integrations.title")} form={checked}>
      <ConnectionStatus connection={connection} />

      <FormCard title={t("settings.google.cards.ids")} icon={<BarChart3 className="size-4 text-primary" aria-hidden />}>
        {ID_FIELDS.map(({ field, step, placeholder }) => {
          const error = errors[field] ? t(`settings.google.ids.${field}.invalid`) : null;
          return (
            <div key={field} id={`field-${field}`} tabIndex={-1} className="flex scroll-mt-28 flex-col gap-1.5 rounded-lg outline-none sm:col-span-2">
              <Label htmlFor={`google-${field}`}>
                {t("settings.google.step", { step })} · {t(`settings.google.ids.${field}.label`)}
              </Label>
              <p id={`google-${field}-hint`} className="text-sm text-muted-foreground">
                {t(`settings.google.ids.${field}.hint`)}
              </p>
              <Input
                id={`google-${field}`}
                dir="ltr"
                className="min-h-11 font-mono"
                placeholder={placeholder}
                value={values[field]}
                onChange={(event) => set(field)(event.target.value.trim())}
                aria-invalid={error !== null}
                aria-describedby={`google-${field}-hint${error ? ` google-${field}-error` : ""}`}
              />
              {error ? (
                <p id={`google-${field}-error`} className="text-sm text-destructive">
                  {error}
                </p>
              ) : null}
            </div>
          );
        })}
      </FormCard>

      <GoogleKeyCard connection={connection} />
      <GoogleTestCard connection={connection} unsaved={form.dirty} />
      {connection.key ? <RemoveKeyCard /> : null}
    </SettingsFormPage>
  );
}
