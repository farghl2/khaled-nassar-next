import type { SettingsValue } from "../domain/settings-group";
import type { ArticleLabel, MediaPreview } from "./ports/site-settings-ports";

/** A group as the settings screens get it (spec 08 §5). */
export type SettingsGroupView = {
  key: string;
  value: SettingsValue;
  /** 0 until the first save; a save sends back the version it loaded. */
  version: number;
  updatedAt: string | null;
  updatedBy: { id: string; name: string } | null;
  /** Preview URLs of the media the value points to, by id. */
  media: Record<string, MediaPreview>;
  /** Titles of the articles the value points to, by id (About's selected articles). */
  articles?: Record<string, ArticleLabel>;
  /** Non-blocking notes from the save (e.g. LOGO_SMALL). */
  warnings: string[];
};

export type SettingsGroupSummary = {
  key: string;
  summary: Record<string, unknown>;
  updatedAt: string | null;
  updatedBy: { id: string; name: string } | null;
};

export type HistoryEntryView = {
  id: string;
  settingKey: string;
  changedPaths: string[];
  /** Built in the reader's dashboard language from the changed fields, e.g. "Brand colour, Site name". */
  label: string;
  version: number;
  restoredFromId: string | null;
  changedBy: { id: string; name: string };
  createdAt: string;
  /** Set on "Pages" entries (settingKey "pages"): a page publish, unpublish or restore (§3.2). Restore goes through the page's revision. */
  page?: { pageId: string; revisionId: string; action: "published" | "unpublished" | "restored"; title: string };
};

export type HistoryEntryDetailView = HistoryEntryView & {
  /** Only the changed fields, before and after. */
  before: SettingsValue;
  after: SettingsValue;
};
