import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { TransactionRunner } from "@/server/platform/database/transaction-runner.port";
import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import type { ArticleEditorView } from "@/shared/contracts/articles.contract";
import { SlugChangeNotConfirmedError, SlugReservedError, SlugTakenError } from "../domain/article-errors";
import type { ArticleRepository } from "../domain/article-repository";
import { suggestAlternative, toArticleSlug } from "../domain/article-slug";
import { LANGUAGES } from "../domain/working-copy";
import type { AfterPublicChange } from "./after-public-change";
import { assertCanEdit } from "./article-access";
import type { ArticleEditorAssembler } from "./article-editor-view";
import type { ArticleRedirects, SlugAvailability } from "./ports/article-ports";
import { articleSlugTag, refreshTagsFor } from "./refresh-tags";

/**
 * Sets the English slug shared by both languages (A-ART-07, F-J06). Before the first publish it changes
 * freely. Once readers have seen it, the change needs `publish` and a confirmation, and both old URLs
 * redirect (301) to the new ones; old slugs stay reserved, except this article's own earlier ones.
 */
export class ChangeSlug {
  constructor(
    private readonly articles: ArticleRepository,
    private readonly availability: SlugAvailability,
    private readonly redirects: ArticleRedirects,
    private readonly editor: ArticleEditorAssembler,
    private readonly after: AfterPublicChange,
    private readonly audit: AuditLog,
    private readonly tx: TransactionRunner,
    private readonly clock: ClockPort,
  ) {}

  async execute(actor: Actor, input: { id: string; slug: string; confirmRedirect?: boolean }): Promise<ArticleEditorView> {
    const article = assertCanEdit(actor, await this.articles.findById(input.id));
    article.assertNotArchived();
    const published = article.wasEverPublished;
    if (published) {
      requirePermission(actor, "publish");
      if (!input.confirmRedirect) throw new SlugChangeNotConfirmedError();
    }
    const slug = toArticleSlug(input.slug);
    const before = article.props.slug;
    if (slug === before) return this.editor.view(article, actor);
    if (await this.articles.slugExists(slug, article.id)) {
      throw new SlugTakenError(await suggestAlternative(slug, (candidate) => this.availability.isTaken(candidate, article.id)));
    }
    if (await this.redirects.isReserved(slug, before ?? undefined)) throw new SlugReservedError();

    article.setSlug(slug, this.clock.now());
    await this.tx.run(async () => {
      await this.articles.save(article);
      if (published && before) await this.redirects.add(before, slug, actor.id);
      await this.audit.record({ actorId: actor.id, action: "article_slug_changed", entityType: "article", entityId: article.id, details: { from: before, to: slug, redirected: published } });
    });
    if (published && before) {
      await this.after.run(article.id, LANGUAGES, [...refreshTagsFor(article, LANGUAGES), ...LANGUAGES.map((language) => articleSlugTag(language, before))]);
    }
    return this.editor.view(article, actor);
  }
}
