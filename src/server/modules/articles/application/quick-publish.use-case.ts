import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { TransactionRunner } from "@/server/platform/database/transaction-runner.port";
import type { IdGenerator } from "@/server/platform/ids/id-generator.port";
import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import type { ArticleEditorView } from "@/shared/contracts/articles.contract";
import { Article } from "../domain/article";
import { ArticleMediaNotUsableError, ArticleSectionNotFoundError, SlugReservedError, SlugTakenError } from "../domain/article-errors";
import type { ArticleRepository, RevisionRepository } from "../domain/article-repository";
import { suggestAlternative, toArticleSlug } from "../domain/article-slug";
import type { ChecklistAnswerInput } from "../domain/publish-rules";
import { applyPatch, EMPTY_COPY, type Language } from "../domain/working-copy";
import type { AfterPublicChange } from "./after-public-change";
import type { ArticleEditorAssembler } from "./article-editor-view";
import type { ArticleRedirects, ArticleTaxonomy, BreakingAnnouncements, MediaGateway, SlugAvailability } from "./ports/article-ports";
import type { PublishGate } from "./publish-gate";
import { refreshTagsFor } from "./refresh-tags";
import { revisionOf } from "./revision-snapshot";

export type QuickPublishInput = {
  clientId: string;
  language: Language;
  headline: string;
  twoLines?: string;
  imageId?: string;
  sectionId: string;
  slug: string;
  checklist: ChecklistAnswerInput[];
  confirmRisky?: boolean;
};

/**
 * Breaking news from a phone in under a minute (A-QUICK-01, F-J04): type Breaking, "two lines" as the
 * first "What happened" point (§2.8), the 3-question checklist, published in one step. The phone's
 * client id makes a retried post (weak signal) return the same article: never published twice.
 */
export class QuickPublish {
  constructor(
    private readonly articles: ArticleRepository,
    private readonly revisions: RevisionRepository,
    private readonly taxonomy: ArticleTaxonomy,
    private readonly media: MediaGateway,
    private readonly slugs: SlugAvailability,
    private readonly redirects: ArticleRedirects,
    private readonly gate: PublishGate,
    private readonly editor: ArticleEditorAssembler,
    private readonly after: AfterPublicChange,
    private readonly breaking: BreakingAnnouncements,
    private readonly audit: AuditLog,
    private readonly tx: TransactionRunner,
    private readonly ids: IdGenerator,
    private readonly clock: ClockPort,
  ) {}

  async execute(actor: Actor, input: QuickPublishInput): Promise<{ view: ArticleEditorView; created: boolean }> {
    requirePermission(actor, "breaking");
    const existing = await this.articles.findByClientRequestId(input.clientId);
    if (existing) return { view: await this.editor.view(existing, actor), created: false };

    if (!(await this.taxonomy.findSection(input.sectionId))) throw new ArticleSectionNotFoundError();
    if (input.imageId) {
      const check = await this.media.check(input.imageId, "image", "featured_image");
      if (!check.ok && check.reason !== "not_ready") throw new ArticleMediaNotUsableError("imageId", check.reason);
    }
    const slug = toArticleSlug(input.slug);
    if (await this.articles.slugExists(slug)) throw new SlugTakenError(await suggestAlternative(slug, (candidate) => this.slugs.isTaken(candidate)));
    if (await this.redirects.isReserved(slug)) throw new SlugReservedError();

    const now = this.clock.now();
    const article = Article.create({
      id: this.ids.newId(),
      translationId: this.ids.newId(),
      language: input.language,
      type: "breaking",
      sectionId: input.sectionId,
      createdBy: actor.id,
      clientRequestId: input.clientId,
      copy: applyPatch(EMPTY_COPY, { title: input.headline, whatHappened: input.twoLines?.trim() ? [input.twoLines] : [] }),
      now,
    });
    article.setSlug(slug, now);
    if (input.imageId) article.updateSettings({ featuredImageId: input.imageId }, now);
    const translation = article.translation(input.language);
    const { answers, risky } = await this.gate.check(actor, article, translation, { answers: input.checklist, confirmRisky: input.confirmRisky });

    await this.tx.run(async () => {
      await this.articles.save(article);
      const revision = await this.revisions.add(revisionOf({ id: this.ids.newId(), article, translation, kind: "first_publish", createdBy: actor.id, now, checklist: answers, riskyConfirmed: risky }));
      translation.publish({ revisionId: revision.id, publisherId: actor.id, now });
      await this.articles.save(article);
      if (input.imageId) await this.media.recordUsage("article", article.id, "featured_image", [input.imageId]);
      await this.audit.record({ actorId: actor.id, action: "article_quick_published", entityType: "article_translation", entityId: translation.props.id, revisionId: revision.id, details: { checklist: answers, riskyConfirmed: risky } });
    });
    await this.after.run(article.id, [input.language], refreshTagsFor(article, [input.language]));
    await this.breaking.published({ articleId: article.id, language: input.language, actorId: actor.id });
    return { view: await this.editor.view(article, actor), created: true };
  }
}
