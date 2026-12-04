"use client";

import { useState, type FormEvent } from "react";
import { ImageIcon, Link2, Save } from "lucide-react";
import { useTranslation } from "react-i18next";
import { FormCard } from "@/shared/components/common/form-fields";
import { Button } from "@/shared/components/ui/button";
import { clearDraft, readDraft, useSaveDraft } from "@/shared/utils/form-draft";
import { suggestSlug } from "@/shared/vocabulary/slug";
import { useFieldErrors } from "../hooks/use-field-errors";
import { useCreateStoryFile } from "../hooks/use-story-files";
import type { StoryFileSlots } from "../lib/story-file-slots";
import { ImageChoice } from "./image-choice";
import { StoryFileSlugInput } from "./story-file-slug-input";
import { EMPTY_FILE_TEXT, StoryFileTextFields, textPayload, type FileTextValues } from "./story-file-text-fields";

type NewFileValues = FileTextValues & { slug: string; imageId: string | null };
const DRAFT_KEY = "story-file:new";

/** "New story file" (spec 05 §8): saved as a draft; the form is kept on the device until it is saved. */
export function StoryFileNewForm({ renderImagePicker }: Pick<StoryFileSlots, "renderImagePicker">) {
  const { t } = useTranslation();
  const [values, setValues] = useState<NewFileValues>(() => ({ ...EMPTY_FILE_TEXT, slug: "", imageId: null, ...readDraft<NewFileValues>(DRAFT_KEY) }));
  const [slugEdited, setSlugEdited] = useState(values.slug !== "");
  const create = useCreateStoryFile();
  const errors = useFieldErrors(create.error);
  useSaveDraft(DRAFT_KEY, values);

  const setText = (field: keyof FileTextValues, value: string) =>
    setValues((current) => ({ ...current, [field]: value, ...(field === "nameEn" && !slugEdited ? { slug: suggestSlug(value) } : {}) }));

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    create.mutate({ ...textPayload(values), slug: values.slug.trim() || null, imageId: values.imageId }, { onSuccess: () => clearDraft(DRAFT_KEY) });
  };

  return (
    <form className="flex flex-col gap-4 pb-20 sm:pb-0" onSubmit={submit} noValidate>
      <StoryFileTextFields values={values} onChange={setText} errors={errors} />
      <FormCard title={t("storyFiles.cards.address")} icon={<Link2 className="size-4 text-primary" aria-hidden />}>
        <StoryFileSlugInput
          id="file-slug"
          value={values.slug}
          onChange={(slug) => {
            setSlugEdited(true);
            setValues((current) => ({ ...current, slug }));
          }}
          error={errors.slug}
        />
      </FormCard>
      <FormCard title={t("storyFiles.cards.image")} icon={<ImageIcon className="size-4 text-primary" aria-hidden />}>
        <ImageChoice imageId={values.imageId} onChange={(imageId) => setValues((current) => ({ ...current, imageId }))} renderImagePicker={renderImagePicker} error={errors.imageId} />
      </FormCard>
      <div data-action-bar className="fixed inset-x-0 bottom-(--dashboard-bottom-bar) z-10 border-t border-border bg-background p-3 sm:static sm:border-0 sm:bg-transparent sm:p-0">
        <Button type="submit" className="min-h-11 w-full sm:w-auto" disabled={create.isPending}>
          <Save className="size-4" aria-hidden />
          {create.isPending ? t("storyFiles.saving") : t("storyFiles.saveDraft")}
        </Button>
      </div>
    </form>
  );
}
