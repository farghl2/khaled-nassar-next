import type { Language } from "../../domain/daily-brief";

/**
 * What the brief use cases need from other modules and outside services (spec 06 §4.3).
 * Modules never import each other's layers: the composition root builds these from their index.ts.
 */

/** A published article in one language, as a brief item links it. */
export type BriefArticleCard = { articleId: string; slug: string; title: string; type: string | null; publishedAt: Date };

/** What a linked article offers to fill an item: its "What happened" points and its "Why it matters". */
export type BriefArticlePrefill = { whatHappened: string[]; whyItMatters: string | null };

export type BriefArticleOption = BriefArticleCard & { prefill: BriefArticlePrefill };

/** The articles module's `ArticlesForBrief` (spec 06 §2 "Changes in built modules", articles item 3). */
export interface PublishedArticles {
  /** Cards of the ids published in the language, in the order given; the rest are left out. */
  cardsByIds(input: { ids: readonly string[]; language: Language }): Promise<BriefArticleCard[]>;
  /** Published articles in the language whose headline matches, newest first, with their prefill. */
  search(input: { language: Language; q: string; limit: number }): Promise<BriefArticleOption[]>;
  briefPrefill(input: { articleId: string; language: Language }): Promise<BriefArticlePrefill | null>;
}

export type ChecklistAnswer = { questionId: string; answer: boolean };
export type RecordedChecklistAnswer = ChecklistAnswer & { questionTextAr: string; questionTextEn: string };

/**
 * Spec 03's short breaking checklist (spec 06 §2.10). Throws spec 03's ARTICLE_CHECKLIST_INCOMPLETE or
 * ARTICLE_CHECKLIST_RISKY_NOT_CONFIRMED; returns the answers with the wording asked, for the audit entry.
 */
export interface BriefChecklist {
  check(input: { answers: readonly ChecklistAnswer[]; confirmRisky: boolean }): Promise<{ answers: RecordedChecklistAnswer[]; risky: boolean }>;
}

export type MediaCheck = { ok: true } | { ok: false; reason: "not_found" | "not_ready" | "wrong_kind" };

export type BriefAudioSummary = { mediaId: string; status: string; bytes: number; durationSeconds: number | null; url: string | null };

/** The media module: AssertMediaUsable, RecordMediaUsage and the audio file's details. */
export interface BriefMedia {
  /** Is this a ready audio file? */
  checkAudio(mediaId: string): Promise<MediaCheck>;
  audio(mediaId: string): Promise<BriefAudioSummary | null>;
  /** Replaces the brief's `audio` usage rows (an empty list removes them). */
  recordAudio(briefId: string, mediaIds: readonly string[]): Promise<void>;
}

/** Refreshes cached public pages (spec 06 §7). Never throws: a failed refresh doesn't undo a saved change. */
export interface PublicRefresh {
  refresh(tags: readonly string[]): Promise<{ ok: boolean }>;
}

/** Tells search engines that URLs changed (IndexNow). Never throws. */
export interface SearchEngines {
  submit(urls: readonly string[]): Promise<void>;
}

/** Push and email for readers: spec 09 decides who is told. Does nothing until then (spec 06 §1). */
export interface ReaderNotifications {
  briefPublished(brief: { id: string; language: Language; briefDate: string }): Promise<void>;
}

export class NoReaderNotifications implements ReaderNotifications {
  async briefPublished(): Promise<void> {}
}

/** Brief settings (spec 06 §2.11): the usual time a brief goes out, "HH:mm" in Kuwait time. */
export interface BriefSettings {
  usualTime(): Promise<string>;
}
