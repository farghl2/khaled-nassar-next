import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { TransactionRunner } from "@/server/platform/database/transaction-runner.port";
import type { IdGenerator } from "@/server/platform/ids/id-generator.port";
import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import type { ArticleEditorView } from "@/shared/contracts/articles.contract";
import type { ArticleRepository, RevisionRepository } from "../domain/article-repository";
import type { ChecklistAnswerInput } from "../domain/publish-rules";
import type { Language } from "../domain/working-copy";
import { assertCanSee } from "./article-access";
import type { ArticleEditorAssembler } from "./article-editor-view";
import type { PublishGate } from "./publish-gate";
import { revisionOf } from "./revision-snapshot";

/**
 * Schedule (A-ART-03): the same checks as publishing, then the text is frozen as a version; the
 * publish-due job publishes that version on time (Kuwait time on screen, stored UTC).
 */
export class ScheduleTranslation {
  constructor(
    private readonly articles: ArticleRepository,
    private readonly revisions: RevisionRepository,
    private readonly gate: PublishGate,
    private readonly editor: ArticleEditorAssembler,
    private readonly audit: AuditLog,
    private readonly tx: TransactionRunner,
    private readonly ids: IdGenerator,
    private readonly clock: ClockPort,
  ) {}

  async execute(actor: Actor, input: { id: string; language: Language; publishAt: Date; checklist: ChecklistAnswerInput[]; confirmRisky?: boolean }): Promise<ArticleEditorView> {
    requirePermission(actor, "publish");
    const article = assertCanSee(actor, await this.articles.findById(input.id));
    const translation = article.translation(input.language);
    const { answers, risky } = await this.gate.check(actor, article, translation, { answers: input.checklist, confirmRisky: input.confirmRisky });
    const now = this.clock.now();
    await this.tx.run(async () => {
      const revision = await this.revisions.add(
        revisionOf({ id: this.ids.newId(), article, translation, kind: "draft", createdBy: actor.id, now, note: "scheduled", checklist: answers, riskyConfirmed: risky }),
      );
      translation.schedule({ revisionId: revision.id, publishAt: input.publishAt, publisherId: actor.id, now });
      await this.articles.save(article);
      await this.audit.record({
        actorId: actor.id,
        action: "article_scheduled",
        entityType: "article_translation",
        entityId: translation.props.id,
        revisionId: revision.id,
        details: { publishAt: input.publishAt.toISOString(), checklist: answers, riskyConfirmed: risky },
      });
    });
    return this.editor.view(article, actor);
  }
}
