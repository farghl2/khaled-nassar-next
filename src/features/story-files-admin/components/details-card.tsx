"use client";

import { useState, type FormEvent } from "react";
import { ImageIcon, Save } from "lucide-react";
import { useTranslation } from "react-i18next";
import { FormCard } from "@/shared/components/common/form-fields";
import { Button } from "@/shared/components/ui/button";
import type { StoryFileEditorViewDto } from "@/shared/contracts/story-files.contract";
import { useFieldErrors } from "../hooks/use-field-errors";
import { useFileMutation } from "../hooks/use-story-files";
import { kuwaitDate } from "../lib/names";
import type { StoryFileSlots } from "../lib/story-file-slots";
import { storyFilesService } from "../services/story-files.service";
import { ImageChoice } from "./image-choice";
import { StoryFileTextFields, textPayload, type FileTextValues } from "./story-file-text-fields";

const textOf = (file: StoryFileEditorViewDto): FileTextValues => ({
  nameAr: file.nameAr ?? "",
  nameEn: file.nameEn ?? "",
  whereAr: file.whereAr ?? "",
  whereEn: file.whereEn ?? "",
  descriptionAr: file.descriptionAr ?? "",
  descriptionEn: file.descriptionEn ?? "",
});

/** Name, "Where things stand", description and image, saved together (spec 05 §8 "Details"). */
export function DetailsCard({ file, renderImagePicker }: { file: StoryFileEditorViewDto } & Pick<StoryFileSlots, "renderImagePicker">) {
  const { t, i18n } = useTranslation();
  const [values, setValues] = useState(() => textOf(file));
  const [imageId, setImageId] = useState(file.imageId);
  const save = useFileMutation(file.id, (payload: ReturnType<typeof textPayload> & { imageId: string | null }) => storyFilesService.update(file.id, payload), "storyFiles.toasts.saved");
  const errors = useFieldErrors(save.error);
  const changed = JSON.stringify(values) !== JSON.stringify(textOf(file)) || imageId !== file.imageId;

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    save.mutate({ ...textPayload(values), imageId });
  };

  return (
    <form className="flex flex-col gap-4" onSubmit={submit} noValidate aria-label={t("storyFiles.cards.details")}>
      <StoryFileTextFields values={values} onChange={(field, value) => setValues((current) => ({ ...current, [field]: value }))} errors={errors} />
      {file.whereUpdatedAt ? <p className="-mt-2 text-xs text-muted-foreground">{t("storyFiles.whereUpdated", { date: kuwaitDate(file.whereUpdatedAt, i18n.language) })}</p> : null}
      <FormCard title={t("storyFiles.cards.image")} icon={<ImageIcon className="size-4 text-primary" aria-hidden />}>
        <ImageChoice imageId={imageId} image={imageId === file.imageId ? file.image : null} onChange={setImageId} renderImagePicker={renderImagePicker} error={errors.imageId} canRemove={file.status === "draft"} />
      </FormCard>
      <Button type="submit" className="min-h-11 self-start" disabled={!changed || save.isPending}>
        <Save className="size-4" aria-hidden />
        {save.isPending ? t("storyFiles.saving") : t("storyFiles.save")}
      </Button>
    </form>
  );
}
