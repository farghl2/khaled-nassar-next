"use client";

import { useState, type FormEvent } from "react";
import { Globe, Link2, Save, Shapes, Type } from "lucide-react";
import { useTranslation } from "react-i18next";
import { FormCard, TextField } from "@/shared/components/common/form-fields";
import { SlugField } from "@/shared/components/common/slug-field";
import { Button } from "@/shared/components/ui/button";
import type { TagAdminDto } from "@/shared/contracts/tags.contract";
import { getChangedFields } from "@/shared/utils/dirty";
import { clearDraft, readDraft, useSaveDraft } from "@/shared/utils/form-draft";
import { suggestSlug } from "@/shared/vocabulary/slug";
import { useCreateTag, useUpdateTag } from "../hooks/use-tags";
import { EMPTY_TAG_FORM, tagFormSchema, type TagFormValues } from "../schemas/tag-form.schema";
import { tagsService } from "../services/tags.service";
import { KindChips } from "./kind-chips";
import { useTagFieldErrors } from "./use-tag-field-errors";

const DRAFT_KEY = "tag:new";

function valuesOf(tag?: TagAdminDto): TagFormValues {
  if (!tag) return EMPTY_TAG_FORM;
  return { nameAr: tag.nameAr, nameEn: tag.nameEn, kind: tag.kind, slug: tag.slug, wikidataId: tag.wikidataId ?? "" };
}

/** Add or edit a tag in the dashboard (spec 04 §8). The slug follows the English name until edited. */
export function TagForm({ tag }: { tag?: TagAdminDto }) {
  const { t } = useTranslation();
  const [values, setValues] = useState<TagFormValues>(() => (tag ? valuesOf(tag) : { ...EMPTY_TAG_FORM, ...readDraft<TagFormValues>(DRAFT_KEY) }));
  const [slugEdited, setSlugEdited] = useState(Boolean(tag) || values.slug !== "");
  const create = useCreateTag({ redirectToList: true });
  const update = useUpdateTag(tag?.id ?? "");
  const pending = create.isPending || update.isPending;
  const { errors, setClientErrors } = useTagFieldErrors(create.error ?? update.error);
  useSaveDraft(DRAFT_KEY, values, !tag);

  const set = <TField extends keyof TagFormValues>(field: TField) => (value: TagFormValues[TField]) =>
    setValues((current) => {
      const next = { ...current, [field]: value };
      if (field === "nameEn" && !slugEdited) next.slug = suggestSlug(String(value));
      return next;
    });

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsed = tagFormSchema.safeParse(values);
    if (!parsed.success) return setClientErrors(parsed.error);
    setClientErrors(null);
    const wikidataId = parsed.data.wikidataId || null;
    if (!tag) return create.mutate({ ...parsed.data, wikidataId }, { onSuccess: () => clearDraft(DRAFT_KEY) });
    const changed = getChangedFields(valuesOf(tag), parsed.data);
    if (Object.keys(changed).length === 0) return;
    update.mutate({ ...changed, ...("wikidataId" in changed ? { wikidataId } : {}) });
  };

  return (
    <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
      <FormCard title={t("taxonomy.tags.cards.name")} icon={<Type className="size-4 text-primary" aria-hidden />}>
        <TextField id="tag-name-ar" label={t("taxonomy.tags.fields.nameAr")} value={values.nameAr} onChange={set("nameAr")} error={errors.nameAr} />
        <TextField id="tag-name-en" label={t("taxonomy.tags.fields.nameEn")} value={values.nameEn} onChange={set("nameEn")} error={errors.nameEn} ltr />
      </FormCard>
      <FormCard title={t("taxonomy.tags.cards.kind")} icon={<Shapes className="size-4 text-primary" aria-hidden />}>
        <div className="sm:col-span-2">
          <KindChips label={t("taxonomy.tags.fields.kind")} value={values.kind} onChange={(kind) => set("kind")(kind ?? "topic")} />
        </div>
      </FormCard>
      <FormCard title={t("taxonomy.tags.cards.link")} icon={<Link2 className="size-4 text-primary" aria-hidden />}>
        <div className="sm:col-span-2">
          <SlugField
            id="tag-slug"
            kind="tags"
            prefix="/ar/tags/"
            value={values.slug}
            onChange={(slug) => {
              setSlugEdited(true);
              set("slug")(slug);
            }}
            check={tagsService.checkSlug}
            {...(tag ? { excludeId: tag.id, savedSlug: tag.slug } : {})}
            error={errors.slug}
          />
        </div>
      </FormCard>
      <FormCard title={t("taxonomy.tags.cards.wikidata")} icon={<Globe className="size-4 text-primary" aria-hidden />}>
        <TextField id="tag-wikidata" label={t("taxonomy.tags.fields.wikidataId")} value={values.wikidataId} onChange={(value) => set("wikidataId")(value.toUpperCase())} error={errors.wikidataId} optional ltr hint={t("taxonomy.tags.wikidataHint")} />
      </FormCard>
      <div data-action-bar className="fixed inset-x-0 bottom-(--dashboard-bottom-bar) z-10 border-t border-border bg-background p-3 sm:static sm:border-0 sm:bg-transparent sm:p-0">
        <Button type="submit" className="min-h-11 w-full sm:w-auto" disabled={pending}>
          <Save className="size-4" aria-hidden />
          {tag ? (pending ? t("taxonomy.tags.saving") : t("taxonomy.tags.save")) : pending ? t("taxonomy.tags.creating") : t("taxonomy.tags.create")}
        </Button>
      </div>
    </form>
  );
}
