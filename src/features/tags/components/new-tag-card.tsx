"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { TextField } from "@/shared/components/common/form-fields";
import { Button } from "@/shared/components/ui/button";
import type { TagKindDto, TagSuggestionDto } from "@/shared/contracts/tags.contract";
import { apiErrorOf } from "@/shared/lib/api-error";
import { suggestSlug } from "@/shared/vocabulary/slug";
import { useCreateTag } from "../hooks/use-tags";
import { tagErrorMessage } from "../hooks/tag-error-message";
import { tagFormSchema } from "../schemas/tag-form.schema";
import { KindChips } from "./kind-chips";

interface NewTagCardProps {
  idPrefix: string;
  typed: string;
  onCreated: (tag: TagSuggestionDto) => void;
  onCancel: () => void;
}

const isArabic = (text: string) => /[؀-ۿ]/.test(text);

/** The small card inside the picker for a tag that doesn't exist yet (spec 04 §2.7): both names and the kind. */
export function NewTagCard({ idPrefix, typed, onCreated, onCancel }: NewTagCardProps) {
  const { t, i18n } = useTranslation();
  const [nameAr, setNameAr] = useState(isArabic(typed) ? typed.trim() : "");
  const [nameEn, setNameEn] = useState(isArabic(typed) ? "" : typed.trim());
  const [kind, setKind] = useState<TagKindDto>("topic");
  const [invalid, setInvalid] = useState(false);
  const create = useCreateTag({ silent: true });
  const existing = apiErrorOf(create.error).meta?.existingTag as TagSuggestionDto | undefined;

  const save = () => {
    const parsed = tagFormSchema.safeParse({ nameAr, nameEn, kind, slug: suggestSlug(nameEn), wikidataId: "" });
    setInvalid(!parsed.success);
    if (!parsed.success) return;
    create.mutate(parsed.data, {
      onSuccess: (tag) => onCreated({ id: tag.id, slug: tag.slug, kind: tag.kind, nameAr: tag.nameAr, nameEn: tag.nameEn, articleCount: 0 }),
    });
  };

  return (
    <div className="flex flex-col gap-3 border-t border-border p-3">
      <p className="text-sm font-semibold">{t("taxonomy.tags.picker.newTitle")}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <TextField id={`${idPrefix}-new-ar`} label={t("taxonomy.tags.fields.nameAr")} value={nameAr} onChange={setNameAr} error={invalid && nameAr.trim().length < 2 ? t("taxonomy.errors.tagNameLength") : undefined} />
        <TextField id={`${idPrefix}-new-en`} label={t("taxonomy.tags.fields.nameEn")} value={nameEn} onChange={setNameEn} ltr error={invalid && nameEn.trim().length < 2 ? t("taxonomy.errors.tagNameLength") : undefined} />
      </div>
      <KindChips label={t("taxonomy.tags.fields.kind")} value={kind} onChange={(next) => setKind(next ?? "topic")} />
      {existing ? (
        <p className="flex flex-wrap items-center gap-2 rounded-md bg-warning-soft p-2 text-sm text-foreground" role="alert">
          {t("taxonomy.tags.picker.existing", { name: i18n.language === "en" ? existing.nameEn : existing.nameAr })}
          <Button type="button" size="sm" variant="outline" className="min-h-11" onClick={() => onCreated({ ...existing, articleCount: 0 })}>
            {t("taxonomy.tags.picker.useExisting")}
          </Button>
        </p>
      ) : create.error ? (
        <p className="text-sm text-destructive" role="alert">{tagErrorMessage(t, create.error)}</p>
      ) : null}
      <div className="flex gap-2">
        <Button type="button" className="min-h-11" disabled={create.isPending} onClick={save}>
          <Plus className="size-4" aria-hidden />
          {create.isPending ? t("taxonomy.tags.creating") : t("taxonomy.tags.create")}
        </Button>
        <Button type="button" variant="outline" className="min-h-11" onClick={onCancel}>{t("taxonomy.tags.picker.cancel")}</Button>
      </div>
    </div>
  );
}
