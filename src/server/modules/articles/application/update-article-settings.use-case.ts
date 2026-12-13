import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { TransactionRunner } from "@/server/platform/database/transaction-runner.port";
import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import type { ArticleEditorView } from "@/shared/contracts/articles.contract";
import type { SharedSettings } from "../domain/article";
import { ArticleMediaNotUsableError, ArticleSectionNotFoundError, ArticleTagsNotFoundError } from "../domain/article-errors";
import type { ArticleRepository } from "../domain/article-repository";
import { assertCanChangeLive, assertCanEdit } from "./article-access";
import type { ArticleEditorAssembler } from "./article-editor-view";
import type { AfterPublicChange } from "./after-public-change";
import { NoBreakingAnnouncements, NoStoryFiles, type ArticleStoryFiles, type ArticleTaxonomy, type BreakingAnnouncements, type MediaGateway } from "./ports/article-ports";
import { refreshTagsFor } from "./refresh-tags";

/**
 * The fields both languages share (spec 03 §2.4): type, section, tags, story files, featured image,
 * sponsorship. On a live article they change what readers see, so they also need `publish`, and the
 * pages that list the article are refreshed after the save (spec 05 §2.12).
 */
export class UpdateArticleSettings {
  constructor(
    private readonly articles: ArticleRepository,
    private readonly taxonomy: ArticleTaxonomy,
    private readonly media: MediaGateway,
    private readonly editor: ArticleEditorAssembler,
    private readonly audit: AuditLog,
    private readonly tx: TransactionRunner,
    private readonly clock: ClockPort,
    private readonly storyFiles: ArticleStoryFiles = new NoStoryFiles(),
    private readonly after?: AfterPublicChange,
    private readonly breaking: BreakingAnnouncements = new NoBreakingAnnouncements(),
  ) {}

  async execute(actor: Actor, id: string, settings: SharedSettings): Promise<ArticleEditorView> {
    const article = assertCanEdit(actor, await this.articles.findById(id));
    article.assertNotArchived();
    assertCanChangeLive(actor, article.isLive);
    if (settings.type === "breaking" && article.props.type !== "breaking") requirePermission(actor, "breaking");

    if (settings.sectionId && !(await this.taxonomy.findSection(settings.sectionId))) throw new ArticleSectionNotFoundError();
    const next: SharedSettings = { ...settings };
    if (settings.tagIds) {
      const { tags, missingIds } = await this.taxonomy.resolveTags(settings.tagIds);
      if (missingIds.length > 0) throw new ArticleTagsNotFoundError(missingIds);
      next.tagIds = tags.map((tag) => tag.id);
    }
    if (settings.storyFileIds) {
      // Files already linked may stay even when closed; new ones must be open (spec 05 §2.1).
      const files = await this.storyFiles.resolve(settings.storyFileIds, article.props.storyFileIds);
      next.storyFileIds = files.map((file) => file.id);
    }
    const warnings: string[] = [];
    if (settings.featuredImageId) {
      const check = await this.media.check(settings.featuredImageId, "image", "featured_image");
      if (!check.ok && check.reason !== "not_ready") throw new ArticleMediaNotUsableError("featuredImageId", check.reason);
      if (check.ok) warnings.push(...check.warnings);
    }

    const before = article.sharedSnapshot();
    const wasBreaking = article.props.type === "breaking";
    article.updateSettings(next, this.clock.now());
    await this.tx.run(async () => {
      await this.articles.save(article);
      if (settings.storyFileIds !== undefined) await this.storyFiles.syncTimeline(article.id, article.props.storyFileIds, actor.id);
      if (settings.featuredImageId !== undefined) {
        await this.media.recordUsage("article", article.id, "featured_image", article.props.featuredImageId ? [article.props.featuredImageId] : []);
      }
      await this.audit.record({
        actorId: actor.id,
        action: "article_settings_changed",
        entityType: "article",
        entityId: article.id,
        details: { before, after: article.sharedSnapshot() },
      });
    });
    const languages = article.translations.filter((translation) => translation.isPublished).map((translation) => translation.props.language);
    if (this.after && languages.length > 0) {
      await this.after.run(article.id, languages, refreshTagsFor(article, languages, before));
    }
    // No longer breaking: its banner ends (spec 06 §2, articles item 1).
    if (wasBreaking && article.props.type !== "breaking") {
      for (const language of languages) await this.breaking.withdrawn({ articleId: article.id, language, actorId: actor.id });
    }
    return this.editor.view(article, actor, warnings);
  }
}
