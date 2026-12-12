"use client";

import { MediaPicker } from "@/features/media-library";
import type { SettingsSlots } from "@/features/site-settings";

/** The page composes features: settings forms get the media picker through a slot (ADR 011). */
export const renderImagePicker: SettingsSlots["renderImagePicker"] = ({ open, onOpenChange, onSelect }) => (
  <MediaPicker open={open} onOpenChange={onOpenChange} kind="image" onSelect={(item) => onSelect({ id: item.id, url: item.urls.preview ?? item.urls.original ?? null })} />
);
