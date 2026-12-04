"use client";

import { FileText, MapPin, Type } from "lucide-react";
import { useTranslation } from "react-i18next";
import { FormCard } from "@/shared/components/common/form-fields";
import { CountedField } from "./counted-field";

export type FileTextValues = { nameAr: string; nameEn: string; whereAr: string; whereEn: string; descriptionAr: string; descriptionEn: string };
export const EMPTY_FILE_TEXT: FileTextValues = { nameAr: "", nameEn: "", whereAr: "", whereEn: "", descriptionAr: "", descriptionEn: "" };

/** Name, "Where things stand" and description per language (spec 05 §8), as cards. */
export function StoryFileTextFields({ values, onChange, errors }: { values: FileTextValues; onChange: (field: keyof FileTextValues, value: string) => void; errors: Partial<Record<keyof FileTextValues, string>> }) {
  const { t } = useTranslation();
  const field = (name: keyof FileTextValues, max: number, extra: { multiline?: boolean; optional?: boolean; hint?: string; ltr?: boolean } = {}) => (
    <CountedField id={`file-${name}`} label={t(`storyFiles.fields.${name}`)} value={values[name]} onChange={(value) => onChange(name, value)} max={max} error={errors[name]} {...extra} />
  );
  return (
    <>
      <FormCard title={t("storyFiles.cards.name")} icon={<Type className="size-4 text-primary" aria-hidden />}>
        {field("nameAr", 80)}
        {field("nameEn", 80, { ltr: true, optional: true })}
      </FormCard>
      <FormCard title={t("storyFiles.cards.where")} icon={<MapPin className="size-4 text-primary" aria-hidden />}>
        {field("whereAr", 600, { multiline: true, hint: t("storyFiles.hints.where") })}
        {field("whereEn", 600, { multiline: true, optional: true, ltr: true, hint: t("storyFiles.hints.where") })}
      </FormCard>
      <FormCard title={t("storyFiles.cards.description")} icon={<FileText className="size-4 text-primary" aria-hidden />}>
        {field("descriptionAr", 300, { multiline: true, optional: true, hint: t("storyFiles.hints.description") })}
        {field("descriptionEn", 300, { multiline: true, optional: true, ltr: true, hint: t("storyFiles.hints.description") })}
      </FormCard>
    </>
  );
}

/** Form values → request: empty text clears (null). */
export function textPayload(values: FileTextValues) {
  const clean = (value: string) => (value.trim() ? value.trim() : null);
  return {
    nameAr: clean(values.nameAr),
    nameEn: clean(values.nameEn),
    whereAr: clean(values.whereAr),
    whereEn: clean(values.whereEn),
    descriptionAr: clean(values.descriptionAr),
    descriptionEn: clean(values.descriptionEn),
  };
}
