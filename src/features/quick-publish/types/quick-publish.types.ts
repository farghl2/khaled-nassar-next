import type { ReactNode } from "react";
import type { ArticleEditorView } from "@/shared/contracts/articles.contract";

export type { ArticleEditorView };

export type QuickLanguage = "ar" | "en";

/** What the phone sends (A-QUICK-01). `clientId` is made on the phone so a retry is never published twice. */
export type QuickPublishRequest = {
  clientId: string;
  language: QuickLanguage;
  headline: string;
  twoLines?: string;
  imageId?: string;
  sectionId: string;
  slug: string;
  checklist: { questionId: string; answer: boolean }[];
  confirmRisky?: boolean;
};

/** A post waiting on the phone ("Waiting to send"), with its photo until it is uploaded. */
export type QueuedPost = QuickPublishRequest & { image?: Blob; imageName?: string; queuedAt: string };

export type SectionOption = { id: string; nameAr: string; nameEn: string };
export type ShareText = { text: string; link: string; articleUrl: string; cards: { landscape: string; portrait: string } };

/** Slots the page fills from other features (features never import each other, ADR 011). */
export interface QuickPublishSlots {
  /** Uploads a photo through the media library and returns its id (credit: the journalist). */
  uploadImage: (file: Blob, name: string) => Promise<string>;
  /** The breaking checklist dialog (3 questions). */
  renderChecklist: (props: { open: boolean; onOpenChange: (open: boolean) => void; onConfirm: (answers: { questionId: string; answer: boolean }[], risky: boolean) => void }) => ReactNode;
  /** Spec 06's BreakingReplaceNotice: "a banner is on, publishing replaces it", before Publish. */
  renderReplaceNotice?: (props: { language: QuickLanguage }) => ReactNode;
  /** Spec 06's banner controls (time left, duration, Hide now) on the done screen. */
  renderBannerControls?: (props: { articleId: string; language: QuickLanguage }) => ReactNode;
  /** Spec 06 phase 2: "Make it live coverage" on the done screen (shown with `live`). */
  renderLiveCoverageLink?: (props: { articleId: string; language: QuickLanguage }) => ReactNode;
}
