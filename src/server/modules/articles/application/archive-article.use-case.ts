import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { TransactionRunner } from "@/server/platform/database/transaction-runner.port";
import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import type { ArticleEditorView } from "@/shared/contracts/articles.contract";
import type { ArticleRepository } from "../domain/article-repository";
import { LANGUAGES } from "../domain/working-copy";
import type { AfterPublicChange } from "./after-public-change";
import { assertCanSee } from "./article-access";
import type { ArticleEditorAssembler } from "./article-editor-view";
import { NoBreakingAnnouncements, type BreakingAnnouncements } from "./ports/article-ports";
import { refreshTagsFor } from "./refresh-tags";

/**
 * Archive or restore (A-ART-03, spec 03 §3.2), with the `delete` permission. Archiving takes every
 * language offline (published → unpublished, scheduled → draft); restoring leaves them there.
 */
export class ArchiveArticle {
  constructor(
    private readonly articles: ArticleRepository,
    private readonly editor: ArticleEditorAssembler,
    private readonly after: AfterPublicChange,
    private readonly audit: AuditLog,
    private readonly tx: TransactionRunner,
    private readonly clock: ClockPort,
    private readonly breaking: BreakingAnnouncements = new NoBreakingAnnouncements(),
  ) {}

  async execute(actor: Actor, input: { id: string; restore?: boolean }): Promise<ArticleEditorView> {
    requirePermission(actor, "delete");
    const article = assertCanSee(actor, await this.articles.findById(input.id));
    const wasLive = article.isLive;
    const liveLanguages = article.translations.filter((translation) => translation.isPublished).map((translation) => translation.props.language);
    if (input.restore) article.restore(this.clock.now());
    else article.archive(this.clock.now());
    await this.tx.run(async () => {
      await this.articles.save(article);
      await this.audit.record({ actorId: actor.id, action: input.restore ? "article_restored" : "article_archived", entityType: "article", entityId: article.id, details: { wasLive } });
    });
    if (wasLive) await this.after.run(article.id, LANGUAGES, refreshTagsFor(article, LANGUAGES));
    if (!input.restore && article.props.type === "breaking") {
      for (const language of liveLanguages) await this.breaking.withdrawn({ articleId: article.id, language, actorId: actor.id });
    }
    return this.editor.view(article, actor);
  }
}
