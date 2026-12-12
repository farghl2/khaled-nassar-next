"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertTriangle, Award, Briefcase, Camera, Eye, LayoutList, Newspaper, PenLine, Share2, Tags, UserRound, Video } from "lucide-react";
import { useTranslation } from "react-i18next";
import { FormCard } from "@/shared/components/common/form-fields";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Switch } from "@/shared/components/ui/switch";
import { aboutValueContract, type SettingsGroupDto } from "@/shared/contracts/site-settings.contract";
import { ABOUT_LIMITS } from "@/shared/vocabulary/about-page";
import { SOCIAL_NETWORKS, type SocialNetwork } from "@/shared/vocabulary/social-accounts";
import { useSettingsForm } from "../../hooks/use-settings-form";
import { clientFieldErrors, useSettingsFieldErrors, type SettingsFieldReason } from "../../hooks/use-settings-field-errors";
import { bioMissingIn } from "../../lib/about";
import type { SettingsSlots } from "../../lib/settings-slots";
import { BilingualField } from "../kit/bilingual-field";
import { MediaField } from "../kit/media-field";
import { ReorderList } from "../kit/reorder-list";
import { SettingsFormPage } from "../kit/settings-form-page";
import { PreviewFrame } from "../preview/preview-frame";
import { BioEditor } from "./bio-editor";
import { ChipInput } from "./chip-input";
import { AwardFields, ExperienceFields } from "./experience-fields";
import { FocusPicker } from "./focus-picker";
import { SelectedArticles } from "./selected-articles";

/** An account from the Social settings, as the About page lists it. */
export type AboutAccount = { key: SocialNetwork; url: string; visible: boolean };

const LANGUAGES = ["ar", "en"] as const;
const LATER_SECTIONS = new Set(["works", "reviews", "request", "contact"]);

interface AboutFormProps extends SettingsSlots {
  group: SettingsGroupDto<"about">;
  /** The Social settings' accounts, or null when this staff member can't read them (every network is then listed). */
  accounts: AboutAccount[] | null;
  /** For the preview's last block; "" when the Identity settings can't be read. */
  opinionStatement: string;
}

/**
 * The About page settings (A-SITE-02, spec 08 §8.1): photo and focus point, name and bios, specialities,
 * experience and awards, the accounts shown, the intro video, selected articles and the section order,
 * with a phone and desktop preview.
 */
export function AboutForm({ group, accounts, opinionStatement, renderImagePicker, renderArticlePicker }: AboutFormProps) {
  const { t } = useTranslation();
  const form = useSettingsForm(group);
  const { values, set } = form;
  const [pickedUrls, setPickedUrls] = useState<Record<string, string>>({});
  const [clientErrors, setClientErrors] = useState<Record<string, SettingsFieldReason>>({});
  // The bio editors keep their own document; a discard remounts them with the saved bio.
  const [editorRound, setEditorRound] = useState(0);
  const errors = useSettingsFieldErrors(form.error, clientErrors);
  const thisYear = new Date().getFullYear();
  const photo = values.photoMediaId ? (group.media[values.photoMediaId] ?? null) : null;
  const photoUrl = values.photoMediaId ? (pickedUrls[values.photoMediaId] ?? photo?.url ?? null) : null;
  const missing = LANGUAGES.filter((language) => bioMissingIn(values, language));
  const shownAccounts: AboutAccount[] = accounts ?? SOCIAL_NETWORKS.map((key) => ({ key, url: "", visible: true }));

  const checked = {
    ...form,
    submit: (onSaved?: () => void) => {
      const parsed = aboutValueContract.safeParse(values);
      const found = parsed.success ? {} : clientFieldErrors(parsed.error.issues);
      setClientErrors(found);
      if (Object.keys(found).length === 0) form.submit(onSaved);
    },
    discard: () => {
      form.discard();
      setEditorRound((round) => round + 1);
    },
  };

  return (
    <SettingsFormPage title={t("settings.groups.about.title")} form={checked}>
      <FormCard title={t("settings.about.cards.photo")} icon={<Camera className="size-4 text-primary" aria-hidden />}>
        <MediaField
          id="photoMediaId"
          label={t("settings.about.fields.photoMediaId")}
          value={values.photoMediaId ? { id: values.photoMediaId, url: photoUrl } : null}
          onChange={(picked) => {
            if (picked?.url) setPickedUrls((current) => ({ ...current, [picked.id]: picked.url as string }));
            set("photoMediaId")(picked?.id ?? null);
          }}
          hint={t("settings.about.photoHint")}
          error={errors.photoMediaId}
          renderImagePicker={renderImagePicker}
        />
        {photoUrl ? <FocusPicker url={photoUrl} value={values.photoFocus} onChange={set("photoFocus")} /> : null}
        <BilingualField id="photoAlt" label={t("settings.about.fields.photoAlt")} value={values.photoAlt} onChange={set("photoAlt")} max={ABOUT_LIMITS.photoAlt} optional hint={t("settings.about.photoAltHint")} error={errors.photoAlt} />
      </FormCard>

      <FormCard title={t("settings.about.cards.who")} icon={<UserRound className="size-4 text-primary" aria-hidden />}>
        <BilingualField id="name" label={t("settings.about.fields.name")} value={values.name} onChange={set("name")} max={ABOUT_LIMITS.name} error={errors.name} />
        <BilingualField id="title" label={t("settings.about.fields.title")} value={values.title} onChange={set("title")} max={ABOUT_LIMITS.title} error={errors.title} />
        <BilingualField id="shortBio" label={t("settings.about.fields.shortBio")} value={values.shortBio} onChange={set("shortBio")} max={ABOUT_LIMITS.shortBio} multiline optional hint={t("settings.about.shortBioHint")} error={errors.shortBio} />
      </FormCard>

      <FormCard title={t("settings.about.cards.bio")} icon={<PenLine className="size-4 text-primary" aria-hidden />}>
        <div id="field-longBio" tabIndex={-1} className="flex scroll-mt-28 flex-col gap-3 rounded-lg outline-none sm:col-span-2">
          {missing.map((language) => (
            <p key={language} role="status" className="flex items-start gap-2 rounded-lg bg-warning/10 p-3 text-sm" data-testid={`bio-missing-${language}`}>
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
              {t("settings.about.bioMissing", { language: t(`settings.about.languages.${language}`) })}
            </p>
          ))}
          <div className="grid gap-4 lg:grid-cols-2">
            {LANGUAGES.map((language) => (
              <div key={`${language}-${editorRound}`} className="flex flex-col gap-1.5">
                <span className="text-xs text-muted-foreground">{t(`settings.form.languages.${language}`)}</span>
                <BioEditor
                  id={`longBio-${language}`}
                  language={language}
                  label={`${t("settings.about.fields.longBio")} (${t(`settings.form.languages.${language}`)})`}
                  value={values.longBio[language]}
                  onChange={(paragraphs) => set("longBio")({ ...values.longBio, [language]: paragraphs })}
                  invalid={Boolean(errors.longBio)}
                />
              </div>
            ))}
          </div>
          {errors.longBio ? <p className="text-sm text-destructive">{errors.longBio}</p> : null}
        </div>
      </FormCard>

      <FormCard title={t("settings.about.cards.specialities")} icon={<Tags className="size-4 text-primary" aria-hidden />}>
        <div id="field-specialities" tabIndex={-1} className="grid scroll-mt-28 gap-4 rounded-lg outline-none sm:col-span-2 lg:grid-cols-2">
          {LANGUAGES.map((language) => (
            <ChipInput key={language} id={`specialities-${language}`} language={language} label={t(`settings.form.languages.${language}`)} value={values.specialities[language]} onChange={(list) => set("specialities")({ ...values.specialities, [language]: list })} />
          ))}
          {errors.specialities ? <p className="text-sm text-destructive">{errors.specialities}</p> : null}
        </div>
      </FormCard>

      <FormCard title={t("settings.about.cards.experience")} icon={<Briefcase className="size-4 text-primary" aria-hidden />}>
        <ExperienceFields value={values.experience} onChange={set("experience")} thisYear={thisYear} error={errors.experience} />
      </FormCard>

      <FormCard title={t("settings.about.cards.awards")} icon={<Award className="size-4 text-primary" aria-hidden />}>
        <AwardFields value={values.awards} onChange={set("awards")} thisYear={thisYear} error={errors.awards} />
      </FormCard>

      <FormCard title={t("settings.about.cards.socials")} icon={<Share2 className="size-4 text-primary" aria-hidden />}>
        <div id="field-hiddenSocials" tabIndex={-1} className="flex scroll-mt-28 flex-col gap-3 rounded-lg outline-none sm:col-span-2">
          <p className="text-sm text-muted-foreground">{t("settings.about.socialsHint")}</p>
          {shownAccounts.length === 0 ? <p className="text-sm text-muted-foreground">{t("settings.about.noAccounts")}</p> : null}
          <ul className="flex flex-col gap-2">
            {shownAccounts.map((account) => {
              const name = t(`settings.navigation.names.${account.key}`);
              const shown = !values.hiddenSocials.includes(account.key);
              return (
                <li key={account.key} className="flex min-h-14 items-center gap-3 rounded-lg border border-border px-3">
                  <label className="flex min-h-11 min-w-11 cursor-pointer items-center justify-center">
                    <Switch
                      size="touch"
                      checked={shown}
                      onCheckedChange={(visible) => set("hiddenSocials")(visible ? values.hiddenSocials.filter((key) => key !== account.key) : [...values.hiddenSocials, account.key])}
                      aria-label={t("settings.about.showAccount", { name })}
                    />
                  </label>
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{name}</span>
                    {account.url ? (
                      <span className="block truncate text-xs text-muted-foreground" dir="ltr">
                        {account.url}
                      </span>
                    ) : null}
                  </span>
                </li>
              );
            })}
          </ul>
          <Link href="/dashboard/settings/social" className="inline-flex min-h-11 items-center self-start font-semibold text-primary underline-offset-4 hover:underline">
            {t("settings.about.editAccounts")}
          </Link>
        </div>
      </FormCard>

      <FormCard title={t("settings.about.cards.video")} icon={<Video className="size-4 text-primary" aria-hidden />}>
        <div id="field-introVideoUrl" tabIndex={-1} className="flex scroll-mt-28 flex-col gap-1.5 rounded-lg outline-none sm:col-span-2">
          <Label htmlFor="intro-video">
            {t("settings.about.fields.introVideoUrl")} <span className="font-normal text-muted-foreground">{t("settings.form.optional")}</span>
          </Label>
          <Input
            id="intro-video"
            dir="ltr"
            inputMode="url"
            placeholder="https://youtu.be/…"
            className="min-h-11"
            value={values.introVideoUrl}
            onChange={(event) => set("introVideoUrl")(event.target.value)}
            aria-invalid={Boolean(errors.introVideoUrl)}
            aria-describedby="intro-video-note"
          />
          <p id="intro-video-note" className={errors.introVideoUrl ? "text-xs text-destructive" : "text-xs text-muted-foreground"}>
            {errors.introVideoUrl ?? t("settings.about.videoHint")}
          </p>
        </div>
      </FormCard>

      <FormCard title={t("settings.about.cards.articles")} icon={<Newspaper className="size-4 text-primary" aria-hidden />}>
        <div id="field-selectedArticles" tabIndex={-1} className="flex scroll-mt-28 flex-col gap-4 rounded-lg outline-none sm:col-span-2">
          <p className="text-sm text-muted-foreground">{t("settings.about.articlesHint")}</p>
          <div className="grid gap-4 lg:grid-cols-2">
            {LANGUAGES.map((language) => (
              <SelectedArticles
                key={language}
                language={language}
                value={values.selectedArticles[language]}
                onChange={(ids) => set("selectedArticles")({ ...values.selectedArticles, [language]: ids })}
                labels={group.articles ?? {}}
                renderArticlePicker={renderArticlePicker}
              />
            ))}
          </div>
          {errors.selectedArticles ? (
            <p role="alert" className="text-sm text-destructive">
              {errors.selectedArticles}
            </p>
          ) : null}
        </div>
      </FormCard>

      <FormCard title={t("settings.about.cards.sections")} icon={<LayoutList className="size-4 text-primary" aria-hidden />}>
        <div id="field-sections" tabIndex={-1} className="flex scroll-mt-28 flex-col gap-3 rounded-lg outline-none sm:col-span-2">
          <p className="text-sm text-muted-foreground">{t("settings.about.sectionsHint")}</p>
          <ReorderList
            label={t("settings.about.cards.sections")}
            items={values.sections}
            itemKey={(section) => section.key}
            itemName={(section) => t(`settings.about.sectionNames.${section.key}`)}
            onChange={set("sections")}
            renderItem={(section) => (
              <div className="flex items-center gap-2">
                <label className="flex min-h-11 min-w-11 cursor-pointer items-center justify-center">
                  <Switch
                    size="touch"
                    checked={section.visible}
                    onCheckedChange={(visible) => set("sections")(values.sections.map((current) => (current.key === section.key ? { ...current, visible } : current)))}
                    aria-label={t("settings.about.showSection", { name: t(`settings.about.sectionNames.${section.key}`) })}
                  />
                </label>
                <span className="min-w-0">
                  <span className={section.visible ? "block font-medium" : "block font-medium text-muted-foreground"}>{t(`settings.about.sectionNames.${section.key}`)}</span>
                  {LATER_SECTIONS.has(section.key) ? <span className="block text-xs text-muted-foreground">{t("settings.about.laterSection")}</span> : null}
                </span>
              </div>
            )}
          />
        </div>
      </FormCard>

      <FormCard title={t("settings.about.cards.preview")} icon={<Eye className="size-4 text-primary" aria-hidden />}>
        <PreviewFrame draft={{ kind: "about", value: values, photo: photoUrl ? { url: photoUrl, width: photo?.width ?? 400, height: photo?.height ?? 400 } : null, accounts: shownAccounts.filter((account) => account.url !== ""), opinionStatement }} />
      </FormCard>
    </SettingsFormPage>
  );
}
