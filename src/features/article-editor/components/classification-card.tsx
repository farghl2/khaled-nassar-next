"use client";

import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import { ARTICLE_TYPES, ARTICLE_TYPE_LABELS, type ArticleType } from "@/shared/vocabulary/article-types";
import type { ArticleEditorView, UpdateArticleSettingsRequest } from "../types/article-editor.types";

interface ClassificationCardProps {
  article: ArticleEditorView;
  disabled: boolean;
  onSave: (input: UpdateArticleSettingsRequest) => void;
}

/**
 * Type and section as chips (A-FORM-01: 2–5 choices… the type list is longer but scanned at a glance).
 * Tags are shown by name; adding tags waits for spec 04's TagPicker. Story file: spec 05.
 */
export function ClassificationCard({ article, disabled, onSave }: ClassificationCardProps) {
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
          <span className="text-sm font-semibold">{t("editor.fields.tags")} <span className="font-normal text-muted-foreground">{t("editor.optional")}</span></span>
          {article.tags.length ? (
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
