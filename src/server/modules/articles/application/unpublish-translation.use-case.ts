import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { TransactionRunner } from "@/server/platform/database/transaction-runner.port";
import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import type { ArticleEditorView } from "@/shared/contracts/articles.contract";
import type { ArticleRepository } from "../domain/article-repository";
import type { Language } from "../domain/working-copy";
import type { AfterPublicChange } from "./after-public-change";
import { assertCanSee } from "./article-access";
import type { ArticleEditorAssembler } from "./article-editor-view";
import { NoBreakingAnnouncements, type BreakingAnnouncements } from "./ports/article-ports";
import { refreshTagsFor } from "./refresh-tags";

/**
 * Takes one language off the site (A-ART-03): its URL then answers "no longer available" (410).
 * With `alsoOtherLanguage`, the other published language goes in the same transaction (F-J05 asks).
 */
export class UnpublishTranslation {
  constructor(
    private readonly articles: ArticleRepository,
    private readonly editor: ArticleEditorAssembler,
    private readonly after: AfterPublicChange,
    private readonly audit: AuditLog,
    private readonly tx: TransactionRunner,
    private readonly clock: ClockPort,
    private readonly breaking: BreakingAnnouncements = new NoBreakingAnnouncements(),
  ) {}

  async execute(actor: Actor, input: { id: string; language: Language; alsoOtherLanguage?: boolean }): Promise<ArticleEditorView> {
    requirePermission(actor, "publish");
    const article = assertCanSee(actor, await this.articles.findById(input.id));
    article.assertNotArchived();
    const now = this.clock.now();
    const targets = [article.translation(input.language)];
    const other = article.otherTranslation(input.language);
    if (input.alsoOtherLanguage && other?.isPublished) targets.push(other);
    for (const translation of targets) translation.unpublish(now);
    const languages = targets.map((translation) => translation.props.language);

    await this.tx.run(async () => {
      await this.articles.save(article);
      for (const translation of targets) {
        await this.audit.record({ actorId: actor.id, action: "article_unpublished", entityType: "article_translation", entityId: translation.props.id, details: { language: translation.props.language } });
      }
    });
    await this.after.run(article.id, languages, refreshTagsFor(article, languages));
    if (article.props.type === "breaking") {
      for (const language of languages) await this.breaking.withdrawn({ articleId: article.id, language, actorId: actor.id });
    }
    return this.editor.view((await this.articles.findById(article.id)) ?? article, actor);
  }
}
