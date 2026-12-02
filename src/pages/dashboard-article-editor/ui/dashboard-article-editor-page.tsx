"use client";

import { use } from "react";
import { notFound } from "next/navigation";
import { ArticleEditorView, type EditorSlots } from "@/features/article-editor";
import { MediaPicker } from "@/features/media-library";
import { TagPicker } from "@/features/tags";

/** The page composes features: the editor gets the media library's picker through a slot (ADR 011). */
const renderMediaPicker: EditorSlots["renderMediaPicker"] = ({ open, onOpenChange, onSelect }) => (
  <MediaPicker open={open} onOpenChange={onOpenChange} kind="image" onSelect={onSelect} />
);

const renderTagPicker: EditorSlots["renderTagPicker"] = ({ value, onChange }) => <TagPicker id="tagIds" value={value} onChange={onChange} />;

export function DashboardArticleEditorPage({ params }: { params: Promise<{ id: string; language: string }> }) {
  const { id, language } = use(params);
  if (language !== "ar" && language !== "en") notFound();
  return (
    <main className="mx-auto flex min-h-dvh max-w-6xl flex-col gap-4 px-4 py-6">
      <ArticleEditorView id={id} language={language} renderMediaPicker={renderMediaPicker} renderTagPicker={renderTagPicker} />
    </main>
  );
}
