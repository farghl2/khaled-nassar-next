"use client";

import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import { ARTICLE_TYPES, ARTICLE_TYPE_LABELS, type ArticleType } from "@/shared/vocabulary/article-types";
import type { ArticleEditorView, EditorSlots, UpdateArticleSettingsRequest } from "../types/article-editor.types";

interface ClassificationCardProps extends Pick<EditorSlots, "renderTagPicker" | "renderStoryFilePicker"> {
  article: ArticleEditorView;
  disabled: boolean;
  onSave: (input: UpdateArticleSettingsRequest) => void;
}

/**
 * Type and section as chips (A-FORM-01: 2–5 choices… the type list is longer but scanned at a glance).
 * Story files use spec 05's StoryFilePicker and tags spec 04's TagPicker, both passed in by the page.
 */
export function ClassificationCard({ article, disabled, onSave, renderTagPicker, renderStoryFilePicker }: ClassificationCardProps) {
  const { t, i18n } = useTranslation();
  const ui = i18n.language === "en" ? "en" : "ar";
  const types = ARTICLE_TYPES.filter((type) => type !== "breaking" || article.can.breaking || article.type === "breaking");
  const chip = (active: boolean) => ({ variant: active ? ("default" as const) : ("outline" as const), "aria-pressed": active, className: "min-h-11 sm:min-h-8", size: "sm" as const, disabled, type: "button" as const });

  return (
    <details open className="rounded-lg border border-border bg-card" id="classification">
      <summary className="flex min-h-11 cursor-pointer items-center p-4 font-semibold">{t("editor.cards.classification")}</summary>
      <div className="flex flex-col gap-4 px-4 pb-4">
        <fieldset id="type" tabIndex={-1} className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-semibold">{t("editor.fields.type")} <span className="text-destructive">*</span></legend>
          <div className="flex flex-wrap gap-2">
            {types.map((type: ArticleType) => (
              <Button key={type} {...chip(article.type === type)} onClick={() => onSave({ type })}>
                {ARTICLE_TYPE_LABELS[type][ui]}
              </Button>
            ))}
          </div>
        </fieldset>
        <fieldset id="sectionId" tabIndex={-1} className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-semibold">{t("editor.fields.section")} <span className="text-destructive">*</span></legend>
          <div className="flex flex-wrap gap-2">
            {article.options.sections.map((section) => (
              <Button key={section.id} {...chip(article.sectionId === section.id)} onClick={() => onSave({ sectionId: section.id })}>
                {ui === "ar" ? section.nameAr : section.nameEn}
              </Button>
            ))}
          </div>
        </fieldset>
        <div className="flex flex-col gap-2">
          <label htmlFor="storyFileIds" className="text-sm font-semibold">
            {t("editor.fields.storyFile")} <span className="font-normal text-muted-foreground">{t("editor.optional")}</span>
          </label>
          {renderStoryFilePicker ? (
            renderStoryFilePicker({ value: article.storyFiles, disabled, onChange: (files) => onSave({ storyFileIds: files.map((file) => file.id) }) })
          ) : (
            <p className="text-sm">{article.storyFiles.map((file) => (ui === "ar" ? file.nameAr || file.nameEn : file.nameEn || file.nameAr)).join("، ") || t("storyFiles.picker.none")}</p>
          )}
        </div>
        <div className="flex flex-col gap-2">
          <span className="text-sm font-semibold">{t("editor.fields.tags")} <span className="font-normal text-muted-foreground">{t("editor.optional")}</span></span>
          {renderTagPicker ? (
            renderTagPicker({ value: article.tags, disabled, onChange: (tags) => onSave({ tagIds: tags.map((tag) => tag.id) }) })
          ) : article.tags.length ? (
            <ul className="flex flex-wrap gap-1.5">
              {article.tags.map((tag) => (
                <li key={tag.id} className="rounded-full bg-muted px-3 py-1 text-sm">{ui === "ar" ? tag.nameAr : tag.nameEn}</li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-muted-foreground">{t("editor.hints.tagsSoon")}</p>
          )}
        </div>
      </div>
    </details>
  );
}
