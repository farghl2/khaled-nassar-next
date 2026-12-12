import type { ReactNode } from "react";

/** Pieces from other features, passed in by the settings pages (features never import each other, ADR 011). */
export interface SettingsSlots {
  /** Choose one article by searching its headline (spec 03's ArticlePicker); the About form lists the chosen ones. */
  renderArticlePicker?: (props: { id: string; onPick: (article: { id: string; title: string }) => void }) => ReactNode;
  renderImagePicker: (props: { open: boolean; onOpenChange: (open: boolean) => void; onSelect: (item: { id: string; url: string | null }) => void }) => ReactNode;
}
