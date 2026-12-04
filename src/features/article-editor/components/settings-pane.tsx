"use client";

import { useTranslation } from "react-i18next";
import { useUpdateSettings } from "../hooks/use-article";
import type { ArticleEditorView, EditorSlots, EditorTranslation } from "../types/article-editor.types";
import { ClassificationCard } from "./classification-card";
import { FeaturedImageCard } from "./featured-image-card";
import { ReadinessCard } from "./readiness-card";
import { ReadyCard } from "./ready-card";
import { TranslationCard } from "./translation-card";
import { PreviewCard } from "./preview-card";

interface SettingsPaneProps extends EditorSlots {
  article: ArticleEditorView;
  language: EditorTranslation["language"];
  showOriginal: boolean;
  onToggleOriginal: () => void;
  checks: Pick<EditorTranslation, "requirements" | "answerReadiness">;
  readOnly: boolean;
  onJump: (field: string) => void;
}

/** The settings panel of collapsible cards (A-ART-12). Shared fields save at once (spec 03 §2.4). */
export function SettingsPane({ article, language, showOriginal, onToggleOriginal, checks, readOnly, onJump, renderMediaPicker, renderTagPicker, renderStoryFilePicker }: SettingsPaneProps) {
  const { t } = useTranslation();
  const update = useUpdateSettings(article.id);
  const disabled = readOnly || update.isPending || (article.isLive && !article.can.publish);
  return (
    <div className="flex flex-col gap-4">
      <ReadyCard requirements={checks.requirements} onJump={onJump} />
      {article.isLive && !article.can.publish ? <p className="text-sm text-muted-foreground">{t("editor.hints.liveSettings")}</p> : null}
      <ClassificationCard article={article} disabled={disabled} onSave={(input) => update.mutate(input)} renderTagPicker={renderTagPicker} renderStoryFilePicker={renderStoryFilePicker} />
      <FeaturedImageCard
        imageId={article.featuredImageId}
        disabled={disabled}
        warnings={article.warnings}
        onChange={(featuredImageId) => update.mutate({ featuredImageId })}
        renderMediaPicker={renderMediaPicker}
      />
      <ReadinessCard readiness={checks.answerReadiness} />
      <TranslationCard article={article} language={language} showOriginal={showOriginal} onToggleOriginal={onToggleOriginal} />
      {article.can.edit ? <PreviewCard id={article.id} language={language} /> : null}
    </div>
  );
}
