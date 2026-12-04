import type { ReactNode } from "react";

export type PickedArticle = { id: string; title: string };

/** Pieces from other features, passed in by the page (features never import each other, ADR 011). */
export interface StoryFileSlots {
  renderImagePicker: (props: { open: boolean; onOpenChange: (open: boolean) => void; onSelect: (item: { id: string }) => void }) => ReactNode;
  renderArticlePicker?: (props: { id: string; value: PickedArticle | null; onChange: (article: PickedArticle | null) => void }) => ReactNode;
}
