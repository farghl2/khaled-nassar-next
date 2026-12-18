import type { ReactNode } from "react";
import type { LiveListItemDto } from "@/shared/contracts/live.contract";

export type LiveLanguage = "ar" | "en";
export type LiveListFilters = { status?: "live" | "ended"; page: number; pageSize: number };
export type LiveListPage = { items: LiveListItemDto[]; meta: { page: number; pageSize: number; total: number } };

/** Start form values from an article (`?fromArticle=`): its published title, slug and summary. */
export type LivePrefill = { language: LiveLanguage; title: string; slug: string; pinnedSummary: string; articleId: string; articleTitle: string };

/** An update waiting on the phone ("Waiting to send"), with its photo until it is uploaded. */
export type QueuedLiveUpdate = {
  clientId: string;
  queuedAt: string;
  coverageId: string;
  text: string;
  isKey: boolean;
  imageId?: string;
  image?: Blob;
  imageName?: string;
};

/** What the console needs from other features (features never import each other, ADR 011). */
export interface LiveEditorSlots {
  /** Uploads a phone photo through the media library and returns its id (credit: the journalist). */
  uploadImage: (file: Blob, name: string) => Promise<string>;
  /** The signed-in staff member may point or hide the breaking banner. */
  canUseBanner: boolean;
  /** Renders nothing on the server; links the coverage's public page. */
  renderPublicLink?: (href: string) => ReactNode;
}
