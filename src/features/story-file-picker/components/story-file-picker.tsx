"use client";

import { X } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { StoryFileOptionDto } from "@/shared/contracts/story-files.contract";
import { useStoryFileOptions } from "../hooks/use-story-file-options";

export type PickedStoryFile = Pick<StoryFileOptionDto, "id" | "nameAr" | "nameEn" | "status">;

/** An article can be in up to 3 files (spec 05 §2.1). */
export const MAX_STORY_FILES = 3;

interface StoryFilePickerProps {
  id: string;
  value: PickedStoryFile[];
  onChange: (files: PickedStoryFile[]) => void;
  disabled?: boolean;
}

/**
 * The "Story file (optional)" field of the article editor (spec 05 §5): the chosen files as chips, in
 * order, the first one marked as the file shown on the article page; a native select adds another, as in
 * the prototype (it opens as the phone's own picker). Drafts are labelled; closed files only show when
 * already linked.
 */
export function StoryFilePicker({ id, value, onChange, disabled = false }: StoryFilePickerProps) {
  const { t, i18n } = useTranslation();
  const ui = i18n.language === "en" ? "en" : "ar";
  const { data: options = [], isPending, isError } = useStoryFileOptions(!disabled);
  const name = (file: PickedStoryFile) => (ui === "en" ? file.nameEn || file.nameAr : file.nameAr || file.nameEn) ?? "";
  const chosenIds = value.map((file) => file.id);
  const available = options.filter((file) => !chosenIds.includes(file.id));
  const full = value.length >= MAX_STORY_FILES;

  return (
    <div className="flex flex-col gap-2">
      {value.length > 0 ? (
        <ol className="flex flex-wrap gap-1.5" aria-label={t("storyFiles.picker.chosen")}>
          {value.map((file, index) => (
            <li key={file.id} className="inline-flex items-center gap-1 rounded-full bg-primary-soft ps-3 text-sm text-primary">
              <span>{name(file)}</span>
              {index === 0 && value.length > 1 ? <span className="text-xs opacity-80">· {t("storyFiles.picker.main")}</span> : null}
              {file.status !== "active" ? <span className="text-xs opacity-80">· {t(`storyFiles.status.${file.status}`)}</span> : null}
              <button
                type="button"
                className="inline-flex size-11 items-center justify-center rounded-full disabled:opacity-50 sm:size-8"
                aria-label={`${t("storyFiles.picker.remove")}: ${name(file)}`}
                disabled={disabled}
                onClick={() => onChange(value.filter((other) => other.id !== file.id))}
              >
                <X className="size-3.5" aria-hidden />
              </button>
            </li>
          ))}
        </ol>
      ) : null}
      {full ? (
        <p className="text-xs text-muted-foreground">{t("storyFiles.picker.limit", { count: MAX_STORY_FILES })}</p>
      ) : (
        <select
          id={id}
          className="min-h-11 w-full rounded-md border border-input bg-background px-3 text-sm disabled:opacity-50 sm:min-h-9"
          value=""
          disabled={disabled || isPending}
          aria-describedby={`${id}-hint`}
          onChange={(event) => {
            const picked = options.find((file) => file.id === event.target.value);
            if (picked) onChange([...value, picked]);
          }}
        >
          <option value="">{value.length === 0 ? t("storyFiles.picker.none") : t("storyFiles.picker.addAnother")}</option>
          {available.map((file) => (
            <option key={file.id} value={file.id}>
              {name(file)}
              {file.status === "draft" ? ` (${t("storyFiles.status.draft")})` : ""}
            </option>
          ))}
        </select>
      )}
      <p id={`${id}-hint`} className="text-xs text-muted-foreground">
        {isError ? t("storyFiles.picker.loadFailed") : !isPending && options.length === 0 && value.length === 0 ? t("storyFiles.picker.noFiles") : t("storyFiles.picker.hint")}
      </p>
    </div>
  );
}
