import type { KeyQuestion } from "./key-question";
import type { StoryFile, StoryFileStatus } from "./story-file";
import type { TimelineEvent } from "./timeline-event";

/** Where story files, their timelines and key questions are stored (spec 05 §4). Prisma versions in infrastructure/. */

export interface StoryFileListFilter {
  status?: StoryFileStatus;
  /** Matches either normalised name or the slug. */
  text?: string;
  page: number;
  pageSize: number;
}

export interface StoryFileRepository {
  findById(id: string): Promise<StoryFile | null>;
  findBySlug(slug: string): Promise<StoryFile | null>;
  findByIds(ids: readonly string[]): Promise<StoryFile[]>;
  /** Active first, then draft, then closed; most recently updated first within each. */
  list(filter: StoryFileListFilter): Promise<{ items: StoryFile[]; total: number }>;
  /** Public files (active or closed), for the public pages and sitemap. */
  listPublic(): Promise<StoryFile[]>;
  /** True when another file has this slug. */
  slugExists(slug: string, excludeId?: string): Promise<boolean>;
  countActive(): Promise<number>;
  save(file: StoryFile): Promise<void>;
  /** Deletes a draft with its events and questions (the foreign keys cascade). */
  delete(id: string): Promise<void>;
}

export interface TimelineEventRepository {
  findById(id: string): Promise<TimelineEvent | null>;
  listForFile(storyFileId: string): Promise<TimelineEvent[]>;
  listForFiles(storyFileIds: readonly string[]): Promise<TimelineEvent[]>;
  /** A linked article's events, one per file it is linked to. */
  findLinked(articleId: string): Promise<TimelineEvent[]>;
  save(event: TimelineEvent): Promise<void>;
  /** Saves the positions of several events together. */
  savePositions(events: readonly TimelineEvent[]): Promise<void>;
  delete(id: string): Promise<void>;
  /** Removes an article's linked events from the given files. */
  deleteLinked(articleId: string, storyFileIds: readonly string[]): Promise<void>;
}

export interface KeyQuestionRepository {
  findById(id: string): Promise<KeyQuestion | null>;
  listForFile(storyFileId: string): Promise<KeyQuestion[]>;
  countForFile(storyFileId: string): Promise<number>;
  save(question: KeyQuestion): Promise<void>;
  /** Rewrites every position of a file's questions in one transaction (the constraint is deferred). */
  saveOrder(questions: readonly KeyQuestion[]): Promise<void>;
  delete(id: string): Promise<void>;
}
