import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { TransactionRunner } from "@/server/platform/database/transaction-runner.port";
import type { IdGenerator } from "@/server/platform/ids/id-generator.port";
import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import type { ArticleEditorView } from "@/shared/contracts/articles.contract";
import { RequirementsMissingError } from "../domain/article-errors";
import type { ArticleRepository, ChecklistQuestionRepository, RevisionRepository } from "../domain/article-repository";
import { answerChecklist, questionsFor, type ChecklistAnswerInput } from "../domain/publish-rules";
import type { Language } from "../domain/working-copy";
import { assertCanSee } from "./article-access";
import type { ArticleEditorAssembler } from "./article-editor-view";
import type { BreakingAnnouncements, PublicRefresh } from "./ports/article-ports";
import { refreshTagsFor } from "./refresh-tags";
import { revisionOf } from "./revision-snapshot";

export type PublishInput = { id: string; language: Language; checklist: ChecklistAnswerInput[]; confirmRisky?: boolean };

/**
 * Publish now (spec 03 §4, F-J02): requirements, the checklist (risky answers confirmed), a
 * `first_publish` version with the answers, the audit entry, then the public pages are refreshed.
 * Approving an article that waits for review is the same action. Publishing one language never
 * touches the other.
 */
export class PublishTranslation {
  constructor(
    private readonly articles: ArticleRepository,
    private readonly revisions: RevisionRepository,
    private readonly questions: ChecklistQuestionRepository,
    private readonly editor: ArticleEditorAssembler,
    private readonly refresh: PublicRefresh,
    private readonly breaking: BreakingAnnouncements,
    private readonly audit: AuditLog,
    private readonly tx: TransactionRunner,
    private readonly ids: IdGenerator,
    private readonly clock: ClockPort,
  ) {}

  async execute(actor: Actor, input: PublishInput): Promise<ArticleEditorView> {
    requirePermission(actor, "publish");
    const article = assertCanSee(actor, await this.articles.findById(input.id));
    article.assertNotArchived();
    if (article.props.type === "breaking") requirePermission(actor, "breaking");
    const translation = article.translation(input.language);

    const { requirements } = await this.editor.checks(article, translation);
    if (requirements.length > 0) throw new RequirementsMissingError(requirements);
    const asked = questionsFor(await this.questions.list(), article.props.type);
    const { answers, risky } = answerChecklist(asked, input.checklist, input.confirmRisky === true);

    const now = this.clock.now();
    const wasInReview = translation.status !== "draft";
    await this.tx.run(async () => {
      const revision = await this.revisions.add(
        revisionOf({ id: this.ids.newId(), article, translation, kind: "first_publish", createdBy: actor.id, now, checklist: answers, riskyConfirmed: risky }),
      );
      translation.publish({ revisionId: revision.id, publisherId: actor.id, now });
      await this.articles.save(article);
      await this.audit.record({
        actorId: actor.id,
        action: wasInReview ? "article_approved_and_published" : "article_published",
        entityType: "article_translation",
        entityId: translation.props.id,
        revisionId: revision.id,
        details: { language: input.language, checklist: answers, riskyConfirmed: risky },
      });
    });

    await this.afterPublic(article.id, input.language, article.props.type === "breaking", refreshTagsFor(article, [input.language]));
    return this.editor.view(article, actor);
  }

  private async afterPublic(articleId: string, language: Language, isBreaking: boolean, tags: string[]): Promise<void> {
    const { ok } = await this.refresh.refresh(tags);
    if (!ok) {
      const article = await this.articles.findById(articleId);
      const translation = article?.findTranslation(language);
      if (article && translation) {
        translation.props.refreshFailedAt = this.clock.now();
        await this.articles.save(article);
      }
    }
    if (isBreaking) await this.breaking.published({ articleId, language });
  }
}
