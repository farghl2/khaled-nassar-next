"use client";

import { use } from "react";
import { notFound } from "next/navigation";
import { ArticleEditorView, type EditorSlots } from "@/features/article-editor";
import { BreakingReplaceNotice } from "@/features/breaking-controls";
import { MediaPicker } from "@/features/media-library";
import { StoryFilePicker } from "@/features/story-file-picker";
import { TagPicker } from "@/features/tags";

/** The page composes features: the editor gets the media, tag and story-file pickers through slots (ADR 011). */
const renderMediaPicker: EditorSlots["renderMediaPicker"] = ({ open, onOpenChange, onSelect }) => (
  <MediaPicker open={open} onOpenChange={onOpenChange} kind="image" onSelect={onSelect} />
);

const renderTagPicker: EditorSlots["renderTagPicker"] = ({ value, onChange }) => <TagPicker id="tagIds" value={value} onChange={onChange} />;

const renderStoryFilePicker: EditorSlots["renderStoryFilePicker"] = ({ value, onChange, disabled }) => (
  <StoryFilePicker id="storyFileIds" value={value} onChange={onChange} disabled={disabled} />
);

/** Spec 06 §2.5: the publish dialog of a breaking article says when publishing replaces the banner. */
const renderBreakingNotice: EditorSlots["renderBreakingNotice"] = ({ language }) => <BreakingReplaceNotice language={language} />;

export function DashboardArticleEditorPage({ params }: { params: Promise<{ id: string; language: string }> }) {
  const { id, language } = use(params);
  if (language !== "ar" && language !== "en") notFound();
  return (
    <div className="flex w-full flex-col gap-5">
      <ArticleEditorView id={id} language={language} renderMediaPicker={renderMediaPicker} renderTagPicker={renderTagPicker} renderStoryFilePicker={renderStoryFilePicker} renderBreakingNotice={renderBreakingNotice} />
    </div>
  );
}
