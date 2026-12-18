import type { InboxStatus } from "@/server/platform/inbox/inbox-status";
import type { WorkKind } from "@/shared/vocabulary/works";
import type { Language } from "./bilingual-text";
import type { ProofreadingRequest } from "./proofreading-request";
import type { RequestCutoffs } from "./retention";
import type { Review } from "./review";
import type { Work } from "./work";

export type PublicWorkFilter = { kind?: WorkKind; bookLanguage?: Language };

export interface WorkRepository {
  save(work: Work): Promise<void>;
  findById(id: string): Promise<Work | null>;
  /** Every work, by position (the dashboard list). */
  listAll(): Promise<Work[]>;
  /** Visible works: featured first, then position (spec 10 §2.4). */
  listVisible(filter: PublicWorkFilter): Promise<Work[]>;
  /** Moves every work down one place, so a new one can take position 0. */
  shiftDown(): Promise<void>;
  /** Positions 0…n in this order. */
  setPositions(ids: readonly string[]): Promise<void>;
  delete(id: string): Promise<void>;
}

export interface ReviewRepository {
  save(review: Review): Promise<void>;
  findById(id: string): Promise<Review | null>;
  /** Every review: pinned first, then position. */
  listAll(): Promise<Review[]>;
  /** Visible reviews (so with permission): pinned first, then position. */
  listVisible(limit?: number): Promise<Review[]>;
  shiftDown(): Promise<void>;
  setPositions(ids: readonly string[]): Promise<void>;
  /** Unpins every review except `exceptId`. */
  unpinOthers(exceptId: string): Promise<void>;
  countForWork(workId: string): Promise<number>;
  /** How many reviews each work has. */
  countByWork(): Promise<Map<string, number>>;
  delete(id: string): Promise<void>;
}

export type ProofreadingRequestFilter = {
  status?: InboxStatus;
  /** true: only suspected spam; false: never spam. */
  spam: boolean;
  /** Matches name, contact and book title, any case. */
  q?: string;
  page: number;
  pageSize: number;
};

export type ProofreadingRequestMatch = { id: string; name: string; contact: string; bookTitle: string; createdAt: Date };

export interface ProofreadingRequestRepository {
  save(request: ProofreadingRequest): Promise<void>;
  findById(id: string): Promise<ProofreadingRequest | null>;
  findByIds(ids: readonly string[]): Promise<ProofreadingRequest[]>;
  list(filter: ProofreadingRequestFilter): Promise<{ items: ProofreadingRequest[]; total: number }>;
  /** Unread requests that aren't suspected spam: the inbox badge. */
  countUnread(): Promise<number>;
  delete(id: string): Promise<void>;
  /** Requests whose contact equals one of `contacts`, or whose name contains `name` (any case). */
  findReaderData(input: { contacts: readonly string[]; name: string | null; limit: number }): Promise<ProofreadingRequestMatch[]>;
  /** Requests past the retention rules, oldest first. */
  listExpired(cutoffs: RequestCutoffs, limit: number): Promise<ProofreadingRequest[]>;
  /** Archived before the cut-off and still holding a sample. */
  listWithExpiredSample(archivedBefore: Date, limit: number): Promise<ProofreadingRequest[]>;
}
