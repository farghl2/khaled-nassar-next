import type { Article } from "../domain/article";
import type { ArticleRevision, RevisionKind } from "../domain/article-revision";
import type { ArticleTranslation } from "../domain/article-translation";
import type { RecordedAnswer } from "../domain/publish-rules";

/** A revision of the working copy as it is now, with the shared fields (spec 03 §3.3). */
export function revisionOf(input: {
  id: string;
  article: Article;
  translation: ArticleTranslation;
  kind: RevisionKind;
  createdBy: string;
  now: Date;
  note?: string | null;
  restoredFromId?: string | null;
  checklist?: RecordedAnswer[];
  riskyConfirmed?: boolean;
}): Omit<ArticleRevision, "version"> {
  return {
    id: input.id,
    translationId: input.translation.props.id,
    kind: input.kind,
    snapshot: { ...structuredClone(input.translation.props.copy), ...input.article.sharedSnapshot(), cardLine: input.translation.props.cardLine },
    note: input.note?.trim() || null,
    restoredFromId: input.restoredFromId ?? null,
    riskyConfirmed: input.riskyConfirmed ?? false,
    checklist: input.checklist ?? [],
    createdBy: input.createdBy,
    createdAt: input.now,
  };
}
