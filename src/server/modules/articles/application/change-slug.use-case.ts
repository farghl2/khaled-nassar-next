import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { TransactionRunner } from "@/server/platform/database/transaction-runner.port";
import type { Actor } from "@/server/platform/permissions/actor";
import type { ArticleEditorView } from "@/shared/contracts/articles.contract";
import { ArticleStatusConflictError, SlugTakenError } from "../domain/article-errors";
import type { ArticleRepository } from "../domain/article-repository";
import { suggestAlternative, toArticleSlug } from "../domain/article-slug";
import { assertCanEdit } from "./article-access";
import type { ArticleEditorAssembler } from "./article-editor-view";
import type { SlugAvailability } from "./ports/article-ports";

/**
 * Sets the English slug shared by both languages (A-ART-07). Before the first publish it changes freely.
 * Changing it after publishing needs a redirect from the old URLs: that arrives with the redirects module
 * (spec 03 slice 4), so until then a published slug can't change.
 */
export class ChangeSlug {
  constructor(
    private readonly articles: ArticleRepository,
    private readonly availability: SlugAvailability,
    private readonly editor: ArticleEditorAssembler,
    private readonly audit: AuditLog,
    private readonly tx: TransactionRunner,
    private readonly clock: ClockPort,
  ) {}

  async execute(actor: Actor, input: { id: string; slug: string; confirmRedirect?: boolean }): Promise<ArticleEditorView> {
    const article = assertCanEdit(actor, await this.articles.findById(input.id));
    article.assertNotArchived();
    if (article.wasEverPublished) throw new ArticleStatusConflictError("change the slug of", "published");
    const slug = toArticleSlug(input.slug);
    if (slug === article.props.slug) return this.editor.view(article, actor);
    const taken = (candidate: string) => this.availability.isTaken(candidate, article.id);
    if (await taken(slug)) throw new SlugTakenError(await suggestAlternative(slug, taken));

    const before = article.props.slug;
    article.setSlug(slug, this.clock.now());
    await this.tx.run(async () => {
      await this.articles.save(article);
      await this.audit.record({ actorId: actor.id, action: "article_slug_changed", entityType: "article", entityId: article.id, details: { from: before, to: slug } });
    });
    return this.editor.view(article, actor);
  }
}
