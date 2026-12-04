"use client";

import { useTranslation } from "react-i18next";
import type { StoryFileOptionDto } from "@/shared/contracts/story-files.contract";
import { useStoryFileById, useStoryFileOptions } from "../hooks/use-story-file-options";

/**
 * "Story file" filter of the dashboard article list (spec 05, A-ART-10). Lists drafts and active files;
 * a closed file chosen from its own page still shows by name.
 */
export function StoryFileFilter({ value, onChange }: { value: string; onChange: (storyFileId: string) => void }) {
  const { t, i18n } = useTranslation();
  const { data: options = [] } = useStoryFileOptions();
  const missing = Boolean(value) && !options.some((file) => file.id === value);
  const { data: chosen } = useStoryFileById(missing ? value : undefined);
  const name = (file: StoryFileOptionDto) => (i18n.language === "en" ? file.nameEn || file.nameAr : file.nameAr || file.nameEn) ?? "";
  const all = missing && chosen ? [chosen, ...options] : options;
  if (all.length === 0 && !value) return null;

  return (
    <select
      aria-label={t("storyFiles.filter.label")}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className="min-h-11 max-w-56 shrink-0 truncate rounded-full border border-border bg-card px-3 text-[0.85rem] font-semibold outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 data-[active=true]:border-primary data-[active=true]:bg-primary-soft data-[active=true]:text-primary sm:min-h-9"
      data-active={Boolean(value)}
    >
      <option value="">{t("storyFiles.filter.all")}</option>
      {all.map((file) => (
        <option key={file.id} value={file.id}>
          {name(file)}
          {file.status !== "active" ? ` (${t(`storyFiles.status.${file.status}`)})` : ""}
        </option>
      ))}
    </select>
  );
}
