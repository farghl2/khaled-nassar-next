"use client";

import { ArticlePicker } from "@/features/article-picker";
import { MediaPicker } from "@/features/media-library";
import type { StoryFileSlots } from "@/features/story-files-admin";

/** The page composes features: story files get the media and article pickers through slots (ADR 011). */
export const renderImagePicker: StoryFileSlots["renderImagePicker"] = ({ open, onOpenChange, onSelect }) => <MediaPicker open={open} onOpenChange={onOpenChange} kind="image" onSelect={onSelect} />;

export const renderArticlePicker: NonNullable<StoryFileSlots["renderArticlePicker"]> = ({ id, value, onChange }) => <ArticlePicker id={id} value={value} onChange={onChange} />;
