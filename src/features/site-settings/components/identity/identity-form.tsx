"use client";

import { useState } from "react";
import { Eye, Palette, PanelBottom, Type } from "lucide-react";
import { useTranslation } from "react-i18next";
import { FormCard } from "@/shared/components/common/form-fields";
import { identityValueContract, type SettingsGroupDto } from "@/shared/contracts/site-settings.contract";
import { isHexColour } from "@/shared/vocabulary/brand-colour";
import { useSettingsForm } from "../../hooks/use-settings-form";
import { clientFieldErrors, useSettingsFieldErrors, type SettingsFieldReason } from "../../hooks/use-settings-field-errors";
import type { SettingsSlots } from "../../lib/settings-slots";
import { BilingualField } from "../kit/bilingual-field";
import { ChoiceChips } from "../kit/choice-chips";
import { MediaField } from "../kit/media-field";
import { SettingsFormPage } from "../kit/settings-form-page";
import { PreviewFrame } from "../preview/preview-frame";
import { BrandColourField, brandColourBlocks } from "./brand-colour-field";
import { IconPreviews } from "./icon-previews";

/** Site identity and appearance (A-SITE-03, spec 08 §8.1): names, logo or letter mark, colour, theme, language, footer. */
export function IdentityForm({ group, renderImagePicker }: { group: SettingsGroupDto<"identity"> } & SettingsSlots) {
  const { t, i18n } = useTranslation();
  const form = useSettingsForm(group);
  const { values, set } = form;
  const [pickedUrls, setPickedUrls] = useState<Record<string, string>>({});
  const [clientErrors, setClientErrors] = useState<Record<string, SettingsFieldReason>>({});
  const errors = useSettingsFieldErrors(form.error, clientErrors);
  const language = i18n.language === "en" ? "en" : "ar";
  const logoUrl = values.logoMediaId ? (pickedUrls[values.logoMediaId] ?? group.media[values.logoMediaId]?.url ?? null) : null;
  const letterMark = values.letterMark[language] || values.letterMark.ar;
  const colour = isHexColour(values.brandColour) ? values.brandColour : group.value.brandColour;

  const checked = {
    ...form,
    submit: (onSaved?: () => void) => {
      const parsed = identityValueContract.safeParse(values);
      const found = parsed.success ? {} : clientFieldErrors(parsed.error.issues);
      setClientErrors(found);
      if (Object.keys(found).length === 0) form.submit(onSaved);
    },
  };

  return (
    <SettingsFormPage title={t("settings.groups.identity.title")} form={checked} saveBlocked={brandColourBlocks(values.brandColour)}>
      <FormCard title={t("settings.identity.cards.name")} icon={<Type className="size-4 text-primary" aria-hidden />}>
        <BilingualField id="siteName" label={t("settings.identity.fields.siteName")} value={values.siteName} onChange={set("siteName")} max={60} error={errors.siteName} />
        <BilingualField id="headerName" label={t("settings.identity.fields.headerName")} value={values.headerName} onChange={set("headerName")} max={24} error={errors.headerName} />
        <BilingualField id="headerSecondLine" label={t("settings.identity.fields.headerSecondLine")} value={values.headerSecondLine} onChange={set("headerSecondLine")} max={30} optional error={errors.headerSecondLine} />
      </FormCard>

      <FormCard title={t("settings.identity.cards.brand")} icon={<Palette className="size-4 text-primary" aria-hidden />}>
        <MediaField
          id="logoMediaId"
          label={t("settings.identity.fields.logoMediaId")}
          value={values.logoMediaId ? { id: values.logoMediaId, url: logoUrl } : null}
          onChange={(picked) => {
            if (picked?.url) setPickedUrls((current) => ({ ...current, [picked.id]: picked.url as string }));
            set("logoMediaId")(picked?.id ?? null);
          }}
          placeholder={
            <span className="grid size-16 place-items-center rounded-lg font-display text-2xl font-bold text-white" style={{ backgroundColor: colour }} aria-hidden>
              {letterMark}
            </span>
          }
          hint={t("settings.identity.logoHint")}
          error={errors.logoMediaId}
          renderImagePicker={renderImagePicker}
        />
        <BilingualField id="letterMark" label={t("settings.identity.fields.letterMark")} value={values.letterMark} onChange={set("letterMark")} max={3} hint={t("settings.identity.letterMarkHint")} error={errors.letterMark} />
        <IconPreviews logoUrl={logoUrl} letterMark={letterMark} colour={colour} />
        <BrandColourField value={values.brandColour} onChange={set("brandColour")} error={errors.brandColour} />
        <ChoiceChips
          id="defaultTheme"
          label={t("settings.identity.fields.defaultTheme")}
          value={values.defaultTheme}
          onChange={set("defaultTheme")}
          options={(["light", "dark", "system"] as const).map((theme) => ({ value: theme, label: t(`settings.identity.themes.${theme}`) }))}
          hint={t("settings.identity.themeHint")}
        />
        <ChoiceChips
          id="defaultLanguage"
          label={t("settings.identity.fields.defaultLanguage")}
          value={values.defaultLanguage}
          onChange={set("defaultLanguage")}
          options={[
            { value: "ar", label: "عربي" },
            { value: "en", label: "English" },
          ]}
          hint={t("settings.identity.languageHint")}
        />
      </FormCard>

      <FormCard title={t("settings.identity.cards.footer")} icon={<PanelBottom className="size-4 text-primary" aria-hidden />}>
        <BilingualField id="opinionStatement" label={t("settings.identity.fields.opinionStatement")} value={values.opinionStatement} onChange={set("opinionStatement")} max={120} multiline rows={2} error={errors.opinionStatement} />
        <BilingualField id="copyrightLine" label={t("settings.identity.fields.copyrightLine")} value={values.copyrightLine} onChange={set("copyrightLine")} max={120} hint={t("settings.identity.copyrightHint")} error={errors.copyrightLine} />
      </FormCard>

      <FormCard title={t("settings.preview.cardTitle")} icon={<Eye className="size-4 text-primary" aria-hidden />}>
        <PreviewFrame draft={{ kind: "identity", value: { ...values, brandColour: colour }, logoUrl }} />
      </FormCard>
    </SettingsFormPage>
  );
}
