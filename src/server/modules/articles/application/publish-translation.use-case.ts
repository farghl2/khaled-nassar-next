import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { TransactionRunner } from "@/server/platform/database/transaction-runner.port";
import type { IdGenerator } from "@/server/platform/ids/id-generator.port";
import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import type { ArticleEditorView } from "@/shared/contracts/articles.contract";
import type { ArticleRepository, RevisionRepository } from "../domain/article-repository";
import type { ChecklistAnswerInput } from "../domain/publish-rules";
import type { Language } from "../domain/working-copy";
import type { AfterPublicChange } from "./after-public-change";
import { assertCanSee } from "./article-access";
import type { ArticleEditorAssembler } from "./article-editor-view";
import type { BreakingAnnouncements } from "./ports/article-ports";
import type { PublishGate } from "./publish-gate";
import { refreshTagsFor } from "./refresh-tags";
import { revisionOf } from "./revision-snapshot";

export type PublishInput = { id: string; language: Language; checklist: ChecklistAnswerInput[]; confirmRisky?: boolean };

/**
 * Publish now, or republish an unpublished version (spec 03 §4, F-J02): requirements, the checklist
 * (risky answers confirmed), a version with the answers, the audit entry, then the public pages are
 * refreshed. Approving an article that waits for review is the same action. Publishing one language
 * never touches the other.
 */
export class PublishTranslation {
  constructor(
    private readonly articles: ArticleRepository,
    private readonly revisions: RevisionRepository,
    private readonly gate: PublishGate,
    private readonly editor: ArticleEditorAssembler,
    private readonly after: AfterPublicChange,
    private readonly breaking: BreakingAnnouncements,
    private readonly audit: AuditLog,
    private readonly tx: TransactionRunner,
    private readonly ids: IdGenerator,
    private readonly clock: ClockPort,
  ) {}

  async execute(actor: Actor, input: PublishInput): Promise<ArticleEditorView> {
    requirePermission(actor, "publish");
    const article = assertCanSee(actor, await this.articles.findById(input.id));
    const translation = article.translation(input.language);
    const { answers, risky } = await this.gate.check(actor, article, translation, { answers: input.checklist, confirmRisky: input.confirmRisky });

    const now = this.clock.now();
    const republish = translation.status === "unpublished";
    const action = republish ? "article_republished" : translation.status === "draft" ? "article_published" : "article_approved_and_published";
    await this.tx.run(async () => {
      const revision = await this.revisions.add(
        revisionOf({ id: this.ids.newId(), article, translation, kind: republish ? "update" : "first_publish", createdBy: actor.id, now, checklist: answers, riskyConfirmed: risky }),
      );
      if (republish) translation.republish({ revisionId: revision.id, now });
      else translation.publish({ revisionId: revision.id, publisherId: actor.id, now });
      await this.articles.save(article);
      await this.audit.record({
        actorId: actor.id,
        action,
        entityType: "article_translation",
        entityId: translation.props.id,
        revisionId: revision.id,
        details: { language: input.language, checklist: answers, riskyConfirmed: risky },
      });
    });

    await this.after.run(article.id, [input.language], refreshTagsFor(article, [input.language]));
    if (article.props.type === "breaking") await this.breaking.published({ articleId: article.id, language: input.language, actorId: actor.id });
    return this.editor.view((await this.articles.findById(article.id)) ?? article, actor);
  }
}
