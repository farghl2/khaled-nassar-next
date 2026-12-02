import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import type { TransactionRunner } from "@/server/platform/database/transaction-runner.port";
import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import { ArticleNotFoundError, CorrectionDescriptionRequiredError } from "../domain/article-errors";
import type { ArticleRepository, CorrectionRepository } from "../domain/article-repository";
import { isValidCorrection, type Correction } from "../domain/article-revision";
import type { Language } from "../domain/working-copy";
import type { AfterPublicChange } from "./after-public-change";
import { assertCanSee } from "./article-access";
import { refreshTagsFor } from "./refresh-tags";

/** A correction is never deleted, only reworded; the audit entry keeps the old and new wording (A-ART-05). */
export class RewordCorrection {
  constructor(
    private readonly articles: ArticleRepository,
    private readonly corrections: CorrectionRepository,
    private readonly after: AfterPublicChange,
    private readonly audit: AuditLog,
    private readonly tx: TransactionRunner,
  ) {}

  async execute(actor: Actor, input: { articleId: string; language: Language; correctionId: string; description: string }): Promise<Correction> {
    requirePermission(actor, "corrections");
    const article = assertCanSee(actor, await this.articles.findById(input.articleId));
    const translation = article.translation(input.language);
    const correction = await this.corrections.findById(input.correctionId);
    if (!correction || correction.translationId !== translation.props.id) throw new ArticleNotFoundError();
    const description = input.description.trim();
    if (!isValidCorrection(description)) throw new CorrectionDescriptionRequiredError();

    const before = correction.description;
    await this.tx.run(async () => {
      await this.corrections.updateDescription(correction.id, description);
      await this.audit.record({
        actorId: actor.id,
        action: "article_correction_reworded",
        entityType: "article_translation",
        entityId: translation.props.id,
        revisionId: correction.revisionId,
        details: { before, after: description },
      });
    });
    if (translation.isPublished) await this.after.run(article.id, [input.language], refreshTagsFor(article, [input.language]));
    return { ...correction, description };
  }
}
