import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { TransactionRunner } from "@/server/platform/database/transaction-runner.port";
import type { IdGenerator } from "@/server/platform/ids/id-generator.port";
import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import type { ArticleEditorView } from "@/shared/contracts/articles.contract";
import { ArticleStatusConflictError, CorrectionDescriptionRequiredError } from "../domain/article-errors";
import type { ArticleRepository, CorrectionRepository, RevisionRepository } from "../domain/article-repository";
import { isValidCorrection } from "../domain/article-revision";
import type { ChangeKind } from "../domain/article-translation";
import type { ChecklistAnswerInput } from "../domain/publish-rules";
import type { Language } from "../domain/working-copy";
import type { AfterPublicChange } from "./after-public-change";
import { assertCanSee } from "./article-access";
import type { ArticleEditorAssembler } from "./article-editor-view";
import type { PublishGate } from "./publish-gate";
import { refreshTagsFor } from "./refresh-tags";
import { revisionOf } from "./revision-snapshot";

export type PublishChangesInput = {
  id: string;
  language: Language;
  kind: ChangeKind;
  correctionDescription?: string;
  checklist?: ChecklistAnswerInput[];
  confirmRisky?: boolean;
};

/**
 * Edits to a live article go live (A-ART-05, F-J06): a minor fix, an update (moves the visible Updated
 * time) or a correction (a description shown on the article and the corrections log; needs
 * `corrections`). Update and correction ask the checklist again (§2.9). When the original language
 * changes, the other language is flagged (§3.4).
 */
export class PublishChanges {
  constructor(
    private readonly articles: ArticleRepository,
    private readonly revisions: RevisionRepository,
    private readonly corrections: CorrectionRepository,
    private readonly gate: PublishGate,
    private readonly editor: ArticleEditorAssembler,
    private readonly after: AfterPublicChange,
    private readonly audit: AuditLog,
    private readonly tx: TransactionRunner,
    private readonly ids: IdGenerator,
    private readonly clock: ClockPort,
  ) {}

  async execute(actor: Actor, input: PublishChangesInput): Promise<ArticleEditorView> {
    requirePermission(actor, "publish");
    const article = assertCanSee(actor, await this.articles.findById(input.id));
    const translation = article.translation(input.language);
    if (!translation.isPublished) throw new ArticleStatusConflictError("publish changes to", translation.status);
    if (!translation.props.hasUnpublishedChanges) throw new ArticleStatusConflictError("publish changes to", "unchanged");
    if (input.kind === "correction") {
      requirePermission(actor, "corrections");
      if (!isValidCorrection(input.correctionDescription ?? "")) throw new CorrectionDescriptionRequiredError();
    }
    const asksChecklist = input.kind !== "minor";
    const { answers, risky } = await this.gate.check(actor, article, translation, asksChecklist ? { answers: input.checklist ?? [], confirmRisky: input.confirmRisky } : null);

    const now = this.clock.now();
    await this.tx.run(async () => {
      const revision = await this.revisions.add(
        revisionOf({ id: this.ids.newId(), article, translation, kind: input.kind, createdBy: actor.id, now, checklist: answers, riskyConfirmed: risky }),
      );
      translation.publishChanges({ revisionId: revision.id, kind: input.kind, now });
      if (input.kind !== "minor") article.originalChanged(input.language, now);
      if (input.kind === "correction") {
        await this.corrections.add({
          id: this.ids.newId(),
          translationId: translation.props.id,
          revisionId: revision.id,
          description: (input.correctionDescription ?? "").trim(),
          correctedAt: now,
          createdBy: actor.id,
        });
      }
      await this.articles.save(article);
      await this.audit.record({
        actorId: actor.id,
        action: `article_${input.kind === "minor" ? "minor_fix" : input.kind}_published`,
        entityType: "article_translation",
        entityId: translation.props.id,
        revisionId: revision.id,
        details: { language: input.language, kind: input.kind, checklist: answers, riskyConfirmed: risky, correction: input.correctionDescription?.trim() },
      });
    });

    await this.after.run(article.id, [input.language], refreshTagsFor(article, [input.language]));
    return this.editor.view((await this.articles.findById(article.id)) ?? article, actor);
  }
}
