"use client";

import { useState, type FormEvent } from "react";
import { BookOpen, ImageIcon, ListChecks, Save } from "lucide-react";
import { useTranslation } from "react-i18next";
import { FormCard, TextField } from "@/shared/components/common/form-fields";
import { Button } from "@/shared/components/ui/button";
import { Checkbox } from "@/shared/components/ui/checkbox";
import { Switch } from "@/shared/components/ui/switch";
import type { WorkDto } from "@/shared/contracts/works.contract";
import { WORK_KINDS } from "@/shared/vocabulary/works";
import { useSaveWork } from "../hooks/use-works";
import { useWorksFieldErrors } from "../hooks/use-works-errors";
import { emptyWork, workPayload, workValues, type BilingualField, type WorkValues, type WorksSlots } from "../lib/work-values";
import { BilingualFields } from "./bilingual-fields";
import { CoverChoice } from "./cover-choice";

/** "Add work" and "Edit work" (A-WORK-01, spec 10 §8): a page, fields grouped in cards, saved with one button. */
export function WorkForm({ work, renderImagePicker }: { work?: WorkDto } & WorksSlots) {
  const { t } = useTranslation();
  const [values, setValues] = useState<WorkValues>(() => (work ? workValues(work) : emptyWork()));
  const save = useSaveWork(work?.id);
  const errors = useWorksFieldErrors(save.error);
  const set = <K extends keyof WorkValues>(key: K, value: WorkValues[K]) => setValues((current) => ({ ...current, [key]: value }));
  const own = [values.bookLanguage];
  const pair = (field: BilingualField) => ({ ar: values[`${field}Ar`], en: values[`${field}En`] });
  const setPair = (field: BilingualField) => (language: "ar" | "en", value: string) => {
    const key: `${BilingualField}Ar` | `${BilingualField}En` = language === "ar" ? `${field}Ar` : `${field}En`;
    setValues((current) => ({ ...current, [key]: value }));
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    save.mutate(workPayload(values));
  };

  return (
    <form className="flex flex-col gap-4 pb-20 sm:pb-0" onSubmit={submit} noValidate>
      <FormCard title={t("worksAdmin.cards.book")} icon={<BookOpen className="size-4 text-primary" aria-hidden />}>
        <fieldset className="flex flex-col gap-2 sm:col-span-2">
          <legend className="text-sm font-medium">{t("worksAdmin.fields.bookLanguage")}</legend>
          <div className="flex gap-2">
            {(["ar", "en"] as const).map((language) => (
              <Button key={language} type="button" variant="outline" className="min-h-11 aria-pressed:border-primary aria-pressed:bg-primary-soft aria-pressed:text-primary" aria-pressed={values.bookLanguage === language} onClick={() => set("bookLanguage", language)}>
                {t(`worksAdmin.languages.${language}`)}
              </Button>
            ))}
          </div>
        </fieldset>
        <BilingualFields field="title" label={t("worksAdmin.fields.title")} values={pair("title")} onChange={setPair("title")} errors={errors} required={own} />
        <BilingualFields field="author" label={t("worksAdmin.fields.author")} values={pair("author")} onChange={setPair("author")} errors={errors} required={own} />
        <BilingualFields field="publisher" label={t("worksAdmin.fields.publisher")} values={pair("publisher")} onChange={setPair("publisher")} errors={errors} />
        <BilingualFields field="genre" label={t("worksAdmin.fields.genre")} values={pair("genre")} onChange={setPair("genre")} errors={errors} />
        <TextField id="work-year" label={t("worksAdmin.fields.year")} value={values.year} onChange={(value) => set("year", value)} ltr {...(errors.year ? { error: errors.year } : {})} />
        <TextField id="work-pages" label={t("worksAdmin.fields.pages")} value={values.pages} onChange={(value) => set("pages", value)} ltr optional {...(errors.pages ? { error: errors.pages } : {})} />
        <TextField id="work-link" label={t("worksAdmin.fields.link")} value={values.link} onChange={(value) => set("link", value)} ltr optional hint={t("worksAdmin.fields.linkHint")} {...(errors.link ? { error: errors.link } : {})} />
      </FormCard>
      <FormCard title={t("worksAdmin.cards.work")} icon={<ListChecks className="size-4 text-primary" aria-hidden />}>
        <fieldset className="flex flex-col gap-2 sm:col-span-2" id="work-kinds" tabIndex={-1} aria-invalid={Boolean(errors.kinds)}>
          <legend className="text-sm font-medium">{t("worksAdmin.fields.kinds")}</legend>
          <div className="flex flex-wrap gap-2">
            {WORK_KINDS.map((kind) => (
              <label key={kind} className="flex min-h-11 items-center gap-2 rounded-lg border border-border px-3 text-sm">
                <Checkbox checked={values.kinds.includes(kind)} onCheckedChange={(on) => set("kinds", on === true ? WORK_KINDS.filter((item) => item === kind || values.kinds.includes(item)) : values.kinds.filter((item) => item !== kind))} />
                {t(`works.kinds.${kind}`)}
              </label>
            ))}
          </div>
          {errors.kinds ? <p className="text-xs text-destructive">{errors.kinds}</p> : null}
        </fieldset>
        <BilingualFields field="note" label={t("worksAdmin.fields.note")} values={pair("note")} onChange={setPair("note")} errors={errors} multiline />
        {(["isVisible", "isFeatured"] as const).map((flag) => (
          <label key={flag} className="flex min-h-11 items-center gap-3 text-sm">
            <Switch checked={values[flag]} onCheckedChange={(on) => set(flag, on)} />
            {t(`worksAdmin.fields.${flag}`)}
          </label>
        ))}
      </FormCard>
      <FormCard title={t("worksAdmin.cards.cover")} icon={<ImageIcon className="size-4 text-primary" aria-hidden />}>
        <CoverChoice coverId={values.coverMediaId} cover={work?.coverMediaId === values.coverMediaId ? work?.cover : null} hue={values.coverHue} onCover={(id) => set("coverMediaId", id)} onHue={(hue) => set("coverHue", hue)} renderImagePicker={renderImagePicker} {...(errors.coverMediaId ? { error: errors.coverMediaId } : {})} />
      </FormCard>
      <div data-action-bar className="fixed inset-x-0 bottom-(--dashboard-bottom-bar) z-10 border-t border-border bg-background p-3 sm:static sm:border-0 sm:bg-transparent sm:p-0">
        <Button type="submit" className="min-h-11 w-full sm:w-auto" disabled={save.isPending}>
          <Save className="size-4" aria-hidden />
          {save.isPending ? t("worksAdmin.saving") : t("worksAdmin.save")}
        </Button>
      </div>
    </form>
  );
}
