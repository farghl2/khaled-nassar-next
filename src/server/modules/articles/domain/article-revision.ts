import type { RecordedAnswer } from "./publish-rules";
import type { SharedSnapshot } from "./article";
import type { WorkingCopy } from "./working-copy";

/**
 * A saved version of one language (spec 03 §2.2, §3.3). `draft` = a version readers never saw.
 * The snapshot keeps the text and the shared fields at that moment.
 */
export type RevisionKind = "draft" | "first_publish" | "minor" | "update" | "correction";

export type RevisionSnapshot = WorkingCopy & SharedSnapshot & { cardLine: string | null };

export type ArticleRevision = {
  id: string;
  translationId: string;
  version: number;
  kind: RevisionKind;
  snapshot: RevisionSnapshot;
  note: string | null;
  restoredFromId: string | null;
  riskyConfirmed: boolean;
  checklist: RecordedAnswer[];
  createdBy: string;
  createdAt: Date;
};

export type Correction = {
  id: string;
  translationId: string;
  revisionId: string;
  description: string;
  correctedAt: Date;
  createdBy: string;
};

export const CORRECTION_MIN = 10;
export const CORRECTION_MAX = 1000;

export function isValidCorrection(description: string): boolean {
  const length = description.trim().length;
  return length >= CORRECTION_MIN && length <= CORRECTION_MAX;
}
