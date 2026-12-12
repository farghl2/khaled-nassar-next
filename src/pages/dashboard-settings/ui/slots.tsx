"use client";

import { ArticlePicker } from "@/features/article-picker";
import { MediaPicker } from "@/features/media-library";
import type { SettingsSlots } from "@/features/site-settings";

/** The page composes features: settings forms get the media picker through a slot (ADR 011). */
export const renderImagePicker: SettingsSlots["renderImagePicker"] = ({ open, onOpenChange, onSelect }) => (
  <MediaPicker open={open} onOpenChange={onOpenChange} kind="image" onSelect={(item) => onSelect({ id: item.id, url: item.urls.preview ?? item.urls.original ?? null })} />
);

/** The About form's selected articles: spec 03's headline search (ADR 011). */
export const renderArticlePicker: NonNullable<SettingsSlots["renderArticlePicker"]> = ({ id, onPick }) => <ArticlePicker id={id} value={null} onChange={(article) => (article ? onPick(article) : undefined)} />;
