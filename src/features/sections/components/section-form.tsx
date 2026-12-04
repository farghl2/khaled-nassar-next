"use client";

import { useState, type FormEvent } from "react";
import { AlignLeft, Link2, Save, Type } from "lucide-react";
import { useTranslation } from "react-i18next";
import { SlugField } from "@/shared/components/common/slug-field";
import { Button } from "@/shared/components/ui/button";
import type { SectionAdminDto } from "@/shared/contracts/sections.contract";
import { getChangedFields } from "@/shared/utils/dirty";
import { clearDraft, readDraft, useSaveDraft } from "@/shared/utils/form-draft";
import { suggestSlug } from "@/shared/vocabulary/slug";
import { useCreateSection, useUpdateSection } from "../hooks/use-sections";
import { EMPTY_SECTION_FORM, sectionFormSchema, type SectionFormValues } from "../schemas/section-form.schema";
import { sectionsService } from "../services/sections.service";
import { FormCard, TextField } from "@/shared/components/common/form-fields";
import { useSectionFieldErrors } from "./use-section-field-errors";

const DRAFT_KEY = "section:new";

function valuesOf(section?: SectionAdminDto): SectionFormValues {
  if (!section) return EMPTY_SECTION_FORM;
  return { nameAr: section.nameAr, nameEn: section.nameEn, descriptionAr: section.descriptionAr ?? "", descriptionEn: section.descriptionEn ?? "", slug: section.slug };
}

/** Add or edit a section (spec 04 §8). The slug follows the English name until it is edited by hand. */
export function SectionForm({ section }: { section?: SectionAdminDto }) {
  const { t } = useTranslation();
  const initial = valuesOf(section);
  const [values, setValues] = useState<SectionFormValues>(() => (section ? initial : { ...initial, ...readDraft<SectionFormValues>(DRAFT_KEY) }));
  const [slugEdited, setSlugEdited] = useState(Boolean(section) || values.slug !== "");
  const create = useCreateSection();
  const update = useUpdateSection(section?.id ?? "");
  const pending = create.isPending || update.isPending;
  const { errors, setClientErrors } = useSectionFieldErrors(create.error ?? update.error);
  useSaveDraft(DRAFT_KEY, values, !section);

  const set = (field: keyof SectionFormValues) => (value: string) =>
    setValues((current) => {
      const next = { ...current, [field]: value };
      if (field === "nameEn" && !slugEdited) next.slug = suggestSlug(value);
      return next;
    });

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsed = sectionFormSchema.safeParse(values);
    if (!parsed.success) return setClientErrors(parsed.error);
    setClientErrors(null);
    const body = { ...parsed.data, descriptionAr: parsed.data.descriptionAr || null, descriptionEn: parsed.data.descriptionEn || null };
    if (!section) return create.mutate(body, { onSuccess: () => clearDraft(DRAFT_KEY) });
    const changed = getChangedFields(valuesOf(section), parsed.data);
    if (Object.keys(changed).length === 0) return;
    update.mutate({ ...changed, ...("descriptionAr" in changed ? { descriptionAr: body.descriptionAr } : {}), ...("descriptionEn" in changed ? { descriptionEn: body.descriptionEn } : {}) });
  };

  return (
    <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
      <FormCard title={t("taxonomy.sections.cards.name")} icon={<Type className="size-4 text-primary" aria-hidden />}>
        <TextField id="section-name-ar" label={t("taxonomy.sections.fields.nameAr")} value={values.nameAr} onChange={set("nameAr")} error={errors.nameAr} />
        <TextField id="section-name-en" label={t("taxonomy.sections.fields.nameEn")} value={values.nameEn} onChange={set("nameEn")} error={errors.nameEn} ltr />
      </FormCard>
      <FormCard title={t("taxonomy.sections.cards.description")} icon={<AlignLeft className="size-4 text-primary" aria-hidden />}>
        <TextField id="section-desc-ar" label={t("taxonomy.sections.fields.descriptionAr")} value={values.descriptionAr} onChange={set("descriptionAr")} error={errors.descriptionAr} optional multiline hint={t("taxonomy.sections.descriptionHint", { count: values.descriptionAr.trim().length })} />
        <TextField id="section-desc-en" label={t("taxonomy.sections.fields.descriptionEn")} value={values.descriptionEn} onChange={set("descriptionEn")} error={errors.descriptionEn} optional multiline ltr hint={t("taxonomy.sections.descriptionHint", { count: values.descriptionEn.trim().length })} />
      </FormCard>
      <FormCard title={t("taxonomy.sections.cards.link")} icon={<Link2 className="size-4 text-primary" aria-hidden />}>
        <div className="sm:col-span-2">
          <SlugField
            id="section-slug"
            kind="sections"
            prefix="/ar/sections/"
            value={values.slug}
            onChange={(slug) => {
              setSlugEdited(true);
              set("slug")(slug);
            }}
            check={sectionsService.checkSlug}
            {...(section ? { excludeId: section.id, savedSlug: section.slug } : {})}
            error={errors.slug}
          />
        </div>
      </FormCard>
      <div data-action-bar className="fixed inset-x-0 bottom-(--dashboard-bottom-bar) z-10 border-t border-border bg-background p-3 sm:static sm:border-0 sm:bg-transparent sm:p-0">
        <Button type="submit" className="min-h-11 w-full sm:w-auto" disabled={pending}>
          <Save className="size-4" aria-hidden />
          {section ? (pending ? t("taxonomy.sections.saving") : t("taxonomy.sections.save")) : pending ? t("taxonomy.sections.creating") : t("taxonomy.sections.create")}
        </Button>
      </div>
    </form>
  );
}
