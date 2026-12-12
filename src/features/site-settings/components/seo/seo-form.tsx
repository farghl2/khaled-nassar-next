"use client";

import { useState } from "react";
import Link from "next/link";
import { EyeOff, FileSearch, Heading, Home, ImageIcon, Link2, Newspaper, ShieldCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import { FormCard } from "@/shared/components/common/form-fields";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Textarea } from "@/shared/components/ui/textarea";
import { seoValueContract, type SettingsGroupDto } from "@/shared/contracts/site-settings.contract";
import { SEO_COUNTERS, TITLE_PLACEHOLDER, TITLE_TEMPLATE_MAX } from "@/shared/vocabulary/seo";
import { useSettingsForm } from "../../hooks/use-settings-form";
import { clientFieldErrors, useSettingsFieldErrors, type SettingsFieldReason } from "../../hooks/use-settings-field-errors";
import type { SettingsSlots } from "../../lib/settings-slots";
import { BilingualField } from "../kit/bilingual-field";
import { MediaField } from "../kit/media-field";
import { SettingsFormPage } from "../kit/settings-form-page";
import { HideFromSearchCard } from "./hide-from-search-card";
import { SearchPreview, SharePreview } from "./seo-previews";
import { SitemapsPanel } from "./sitemaps-panel";

const sameAsLines = (text: string) =>
  text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

/** Site-wide search settings (A-SITE-06, spec 08 §8.1): titles, descriptions, share image, publisher, verification, sitemaps, hide from search. */
export function SeoForm({ group, renderImagePicker }: { group: SettingsGroupDto<"seo"> } & SettingsSlots) {
  const { t, i18n } = useTranslation();
  const form = useSettingsForm(group);
  const { values, set } = form;
  const language = i18n.language === "en" ? "en" : "ar";
  const [pickedUrls, setPickedUrls] = useState<Record<string, string>>({});
  const [clientErrors, setClientErrors] = useState<Record<string, SettingsFieldReason>>({});
  const [confirmation, setConfirmation] = useState("");
  const errors = useSettingsFieldErrors(form.error, clientErrors);
  const [sameAsText, setSameAsText] = useState(values.extraSameAs.join("\n"));
  const imageUrl = (id: string | null) => (id ? (pickedUrls[id] ?? group.media[id]?.url ?? null) : null);
  const turningHidingOn = values.hideFromSearch && !group.value.hideFromSearch;

  // Discarding or reloading the saved value puts the lines back (typing changes both together).
  if (sameAsLines(sameAsText).join("\n") !== values.extraSameAs.join("\n")) setSameAsText(values.extraSameAs.join("\n"));

  const checked = {
    ...form,
    submit: (onSaved?: () => void) => {
      const parsed = seoValueContract.safeParse(values);
      const found: Record<string, SettingsFieldReason> = parsed.success ? {} : clientFieldErrors(parsed.error.issues);
      if (turningHidingOn && confirmation.trim() === "") found.confirmation = "required";
      setClientErrors(found);
      if (Object.keys(found).length === 0) form.submit(onSaved, turningHidingOn ? confirmation : undefined);
    },
  };

  const pick = (field: "defaultShareImageMediaId" | "publisherLogoMediaId") => (picked: { id: string; url: string | null } | null) => {
    if (picked?.url) setPickedUrls((current) => ({ ...current, [picked.id]: picked.url as string }));
    set(field)(picked?.id ?? null);
  };

  return (
    <SettingsFormPage title={t("settings.groups.seo.title")} form={checked}>
      <FormCard title={t("settings.seo.cards.template")} icon={<Heading className="size-4 text-primary" aria-hidden />}>
        <BilingualField
          id="titleTemplate"
          label={t("settings.seo.fields.titleTemplate")}
          value={values.titleTemplate}
          onChange={set("titleTemplate")}
          max={TITLE_TEMPLATE_MAX + TITLE_PLACEHOLDER.length}
          hint={t("settings.seo.titleTemplateHint")}
          error={errors.titleTemplate}
        />
        <SearchPreview template={values.titleTemplate[language]} description={values.defaultDescription[language] || values.homeDescription[language]} language={language} />
      </FormCard>

      <FormCard title={t("settings.seo.cards.home")} icon={<Home className="size-4 text-primary" aria-hidden />}>
        <BilingualField id="homeTitle" label={t("settings.seo.fields.homeTitle")} value={values.homeTitle} onChange={set("homeTitle")} max={SEO_COUNTERS.homeTitle.max} error={errors.homeTitle} />
        <BilingualField
          id="homeDescription"
          label={t("settings.seo.fields.homeDescription")}
          value={values.homeDescription}
          onChange={set("homeDescription")}
          max={SEO_COUNTERS.homeDescription.max}
          recommendedMin={SEO_COUNTERS.homeDescription.min}
          multiline
          hint={t("settings.seo.descriptionHint", { min: SEO_COUNTERS.homeDescription.min, max: SEO_COUNTERS.homeDescription.max })}
          error={errors.homeDescription}
        />
        <BilingualField
          id="defaultDescription"
          label={t("settings.seo.fields.defaultDescription")}
          value={values.defaultDescription}
          onChange={set("defaultDescription")}
          max={SEO_COUNTERS.defaultDescription.max}
          recommendedMin={SEO_COUNTERS.defaultDescription.min}
          multiline
          hint={t("settings.seo.defaultDescriptionHint")}
          error={errors.defaultDescription}
        />
      </FormCard>

      <FormCard title={t("settings.seo.cards.share")} icon={<ImageIcon className="size-4 text-primary" aria-hidden />}>
        <MediaField
          id="defaultShareImageMediaId"
          label={t("settings.seo.fields.defaultShareImageMediaId")}
          value={values.defaultShareImageMediaId ? { id: values.defaultShareImageMediaId, url: imageUrl(values.defaultShareImageMediaId) } : null}
          onChange={pick("defaultShareImageMediaId")}
          hint={t("settings.seo.shareImageHint")}
          error={errors.defaultShareImageMediaId}
          renderImagePicker={renderImagePicker}
        />
        <SharePreview imageUrl={imageUrl(values.defaultShareImageMediaId)} title={values.homeTitle[language]} description={values.homeDescription[language]} language={language} />
      </FormCard>

      <FormCard title={t("settings.seo.cards.publisher")} icon={<Newspaper className="size-4 text-primary" aria-hidden />}>
        <BilingualField id="publisherName" label={t("settings.seo.fields.publisherName")} value={values.publisherName} onChange={set("publisherName")} max={120} error={errors.publisherName} />
        <MediaField
          id="publisherLogoMediaId"
          label={t("settings.seo.fields.publisherLogoMediaId")}
          value={values.publisherLogoMediaId ? { id: values.publisherLogoMediaId, url: imageUrl(values.publisherLogoMediaId) } : null}
          onChange={pick("publisherLogoMediaId")}
          hint={t("settings.seo.publisherLogoHint")}
          error={errors.publisherLogoMediaId}
          renderImagePicker={renderImagePicker}
        />
        <div id="field-extraSameAs" tabIndex={-1} className="flex scroll-mt-28 flex-col gap-1.5 rounded-lg outline-none sm:col-span-2">
          <Label htmlFor="extra-same-as">{t("settings.seo.fields.extraSameAs")}</Label>
          <Textarea
            id="extra-same-as"
            dir="ltr"
            rows={3}
            value={sameAsText}
            onChange={(event) => {
              setSameAsText(event.target.value);
              set("extraSameAs")(sameAsLines(event.target.value));
            }}
            aria-invalid={Boolean(errors.extraSameAs)}
            aria-describedby="extra-same-as-note"
          />
          <p id="extra-same-as-note" className={errors.extraSameAs ? "text-sm text-destructive" : "text-sm text-muted-foreground"}>
            {errors.extraSameAs ?? t("settings.seo.sameAsHint")}
          </p>
        </div>
      </FormCard>

      <FormCard title={t("settings.seo.cards.verification")} icon={<ShieldCheck className="size-4 text-primary" aria-hidden />}>
        {(["google", "bing"] as const).map((engine) => (
          <div key={engine} id={`field-verification-${engine}`} className="flex flex-col gap-1.5">
            <Label htmlFor={`verification-${engine}`}>{t(`settings.seo.fields.verification.${engine}`)}</Label>
            <Input
              id={`verification-${engine}`}
              dir="ltr"
              className="min-h-11"
              placeholder={engine === "google" ? "google-site-verification=…" : "msvalidate.01=…"}
              value={values.verification[engine]}
              onChange={(event) => set("verification")({ ...values.verification, [engine]: event.target.value })}
              aria-invalid={Boolean(errors.verification)}
            />
          </div>
        ))}
        <p className={errors.verification ? "text-sm text-destructive sm:col-span-2" : "text-sm text-muted-foreground sm:col-span-2"}>{errors.verification ?? t("settings.seo.verificationHint")}</p>
      </FormCard>

      <FormCard title={t("settings.seo.cards.sitemaps")} icon={<FileSearch className="size-4 text-primary" aria-hidden />}>
        <SitemapsPanel />
        <Link href="/dashboard/settings/seo/redirects" className="inline-flex min-h-11 items-center gap-2 font-medium text-primary underline-offset-4 hover:underline sm:col-span-2">
          <Link2 className="size-4" aria-hidden />
          {t("settings.seo.openRedirects")}
        </Link>
      </FormCard>

      <FormCard title={t("settings.seo.cards.hide")} icon={<EyeOff className="size-4 text-destructive" aria-hidden />}>
        <HideFromSearchCard
          hidden={values.hideFromSearch}
          savedHidden={group.value.hideFromSearch}
          onChange={(hidden) => {
            set("hideFromSearch")(hidden);
            if (!hidden) setConfirmation("");
          }}
          confirmation={confirmation}
          onConfirmationChange={setConfirmation}
          error={errors.confirmation}
        />
      </FormCard>
    </SettingsFormPage>
  );
}
