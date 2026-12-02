import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { TransactionRunner } from "@/server/platform/database/transaction-runner.port";
import type { IdGenerator } from "@/server/platform/ids/id-generator.port";
import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import type { ArticleEditorView } from "@/shared/contracts/articles.contract";
import { RequirementsMissingError } from "../domain/article-errors";
import type { ArticleRepository, RevisionRepository } from "../domain/article-repository";
import type { Language } from "../domain/working-copy";
import { assertCanEdit } from "./article-access";
import type { ArticleEditorAssembler } from "./article-editor-view";
import { revisionOf } from "./revision-snapshot";

/**
 * "Submit for review" (A-USER-02, F-J22): for people without `publish`. Every requirement must be met
 * (the reviewer answers the checklist); a `draft` version keeps what was submitted. People who can
 * publish see the "Waiting for review" count in the list (email later, as spec 01 §2.1).
 */
export class SubmitForReview {
  constructor(
    private readonly articles: ArticleRepository,
    private readonly revisions: RevisionRepository,
    private readonly editor: ArticleEditorAssembler,
    private readonly audit: AuditLog,
    private readonly tx: TransactionRunner,
    private readonly ids: IdGenerator,
    private readonly clock: ClockPort,
  ) {}

  async execute(actor: Actor, input: { id: string; language: Language }): Promise<ArticleEditorView> {
    requirePermission(actor, "draft");
    const article = assertCanEdit(actor, await this.articles.findById(input.id));
    article.assertNotArchived();
    const translation = article.translation(input.language);
    const { requirements } = await this.editor.checks(article, translation);
    if (requirements.length > 0) throw new RequirementsMissingError(requirements);
    const now = this.clock.now();
    translation.submit(actor.id, now);
    await this.tx.run(async () => {
      const revision = await this.revisions.add(revisionOf({ id: this.ids.newId(), article, translation, kind: "draft", createdBy: actor.id, now, note: "submitted for review" }));
      await this.articles.save(article);
      await this.audit.record({ actorId: actor.id, action: "article_submitted_for_review", entityType: "article_translation", entityId: translation.props.id, revisionId: revision.id });
    });
    return this.editor.view(article, actor);
  }
}
