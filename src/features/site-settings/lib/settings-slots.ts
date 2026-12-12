import type { ReactNode } from "react";

/** Pieces from other features, passed in by the settings pages (features never import each other, ADR 011). */
export interface SettingsSlots {
  renderImagePicker: (props: { open: boolean; onOpenChange: (open: boolean) => void; onSelect: (item: { id: string; url: string | null }) => void }) => ReactNode;
}
