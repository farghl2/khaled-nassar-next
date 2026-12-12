"use client";

import { Plus, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Switch } from "@/shared/components/ui/switch";
import type { AboutSettings } from "@/shared/contracts/site-settings.contract";
import { ABOUT_LIMITS } from "@/shared/vocabulary/about-page";
import { newAward, newExperience } from "../../lib/about";

type Experience = AboutSettings["experience"][number];
type Award = AboutSettings["awards"][number];
type Bilingual = { ar: string; en: string };

/** Arabic and English inputs for one text of a row, side by side from 640 px. */
function PairInput({ id, label, value, onChange, max }: { id: string; label: string; value: Bilingual; onChange: (value: Bilingual) => void; max: number }) {
  const { t } = useTranslation();
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1 text-sm font-medium">{label}</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {(["ar", "en"] as const).map((language) => (
          <Input
            key={language}
            id={`${id}-${language}`}
            lang={language}
            dir={language === "ar" ? "rtl" : "ltr"}
            className="min-h-11"
            maxLength={max}
            aria-label={`${label} (${t(`settings.form.languages.${language}`)})`}
            placeholder={t(`settings.form.languages.${language}`)}
            value={value[language]}
            onChange={(event) => onChange({ ...value, [language]: event.target.value })}
          />
        ))}
      </div>
    </fieldset>
  );
}

function YearInput({ id, label, value, onChange, disabled }: { id: string; label: string; value: number | null; onChange: (year: number) => void; disabled?: boolean }) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id} className="text-sm font-medium">
        {label}
      </Label>
      <Input id={id} type="number" inputMode="numeric" dir="ltr" min={1900} max={2200} className="min-h-11 w-28" disabled={disabled} value={value ?? ""} onChange={(event) => onChange(Number(event.target.value))} />
    </div>
  );
}

/** Repeatable experience rows: role, organisation and years; "Present" for a role still held (spec 08 §8.1). */
export function ExperienceFields({ value, onChange, thisYear, error }: { value: readonly Experience[]; onChange: (rows: Experience[]) => void; thisYear: number; error?: string }) {
  const { t } = useTranslation();
  const update = (index: number, change: Partial<Experience>) => onChange(value.map((row, current) => (current === index ? { ...row, ...change } : row)));
  return (
    <div id="field-experience" tabIndex={-1} className="flex scroll-mt-28 flex-col gap-3 rounded-lg outline-none sm:col-span-2">
      <p className="text-xs text-muted-foreground">{t("settings.about.experienceHint")}</p>
      {value.length === 0 ? <p className="text-sm text-muted-foreground">{t("settings.about.emptyExperience")}</p> : null}
      <ol className="flex flex-col gap-3">
        {value.map((row, index) => (
          <li key={index} className="flex flex-col gap-3 rounded-lg border border-border p-3">
            <PairInput id={`experience-${index}-role`} label={t("settings.about.fields.role")} value={row.role} onChange={(role) => update(index, { role })} max={80} />
            <PairInput id={`experience-${index}-organisation`} label={t("settings.about.fields.organisation")} value={row.organisation} onChange={(organisation) => update(index, { organisation })} max={80} />
            <div className="flex flex-wrap items-end gap-3">
              <YearInput id={`experience-${index}-from`} label={t("settings.about.fields.fromYear")} value={row.fromYear} onChange={(fromYear) => update(index, { fromYear })} />
              <YearInput id={`experience-${index}-to`} label={t("settings.about.fields.toYear")} value={row.toYear} disabled={row.toYear === null} onChange={(toYear) => update(index, { toYear })} />
              <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
                <Switch size="touch" checked={row.toYear === null} onCheckedChange={(current) => update(index, { toYear: current ? null : thisYear })} />
                {t("settings.about.current")}
              </label>
              <Button type="button" variant="ghost" className="ms-auto min-h-11 text-destructive" onClick={() => onChange(value.filter((_, current) => current !== index))}>
                <Trash2 className="size-4" aria-hidden />
                {t("settings.about.removeRow")}
              </Button>
            </div>
          </li>
        ))}
      </ol>
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      <Button type="button" variant="outline" className="min-h-11 self-start" disabled={value.length >= ABOUT_LIMITS.experience} onClick={() => onChange([...value, newExperience(thisYear)])}>
        <Plus className="size-4" aria-hidden />
        {t("settings.about.addExperience")}
      </Button>
    </div>
  );
}

/** Repeatable award rows: name and year. */
export function AwardFields({ value, onChange, thisYear, error }: { value: readonly Award[]; onChange: (rows: Award[]) => void; thisYear: number; error?: string }) {
  const { t } = useTranslation();
  const update = (index: number, change: Partial<Award>) => onChange(value.map((row, current) => (current === index ? { ...row, ...change } : row)));
  return (
    <div id="field-awards" tabIndex={-1} className="flex scroll-mt-28 flex-col gap-3 rounded-lg outline-none sm:col-span-2">
      {value.length === 0 ? <p className="text-sm text-muted-foreground">{t("settings.about.emptyAwards")}</p> : null}
      <ol className="flex flex-col gap-3">
        {value.map((row, index) => (
          <li key={index} className="flex flex-col gap-3 rounded-lg border border-border p-3">
            <PairInput id={`award-${index}-name`} label={t("settings.about.fields.awardName")} value={row.name} onChange={(name) => update(index, { name })} max={120} />
            <div className="flex flex-wrap items-end gap-3">
              <YearInput id={`award-${index}-year`} label={t("settings.about.fields.awardYear")} value={row.year} onChange={(year) => update(index, { year })} />
              <Button type="button" variant="ghost" className="ms-auto min-h-11 text-destructive" onClick={() => onChange(value.filter((_, current) => current !== index))}>
                <Trash2 className="size-4" aria-hidden />
                {t("settings.about.removeRow")}
              </Button>
            </div>
          </li>
        ))}
      </ol>
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      <Button type="button" variant="outline" className="min-h-11 self-start" disabled={value.length >= ABOUT_LIMITS.awards} onClick={() => onChange([...value, newAward(thisYear)])}>
        <Plus className="size-4" aria-hidden />
        {t("settings.about.addAward")}
      </Button>
    </div>
  );
}
