"use client";

import { MediaPicker } from "@/features/media-library";
import type { WorksSlots } from "@/features/works-admin";

/** The page composes features: the work form gets the media picker through a slot (ADR 011). */
export const renderImagePicker: WorksSlots["renderImagePicker"] = ({ open, onOpenChange, onSelect }) => <MediaPicker open={open} onOpenChange={onOpenChange} kind="image" onSelect={onSelect} />;
