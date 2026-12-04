import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import { CACHE_TAGS } from "@/server/platform/cache-revalidation/cache-tags";
import type { PageRevalidator } from "@/server/platform/cache-revalidation/page-revalidator.port";
import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { TransactionRunner } from "@/server/platform/database/transaction-runner.port";
import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import type { SectionRepository } from "../domain/section-repository";
import { InvalidMoveTargetError, SectionNotFoundError } from "../domain/taxonomy-errors";
import type { ArticleTaxonomyUsage } from "./ports/article-taxonomy-usage.port";
import type { SlugRedirects } from "./ports/slug-redirects.port";

/**
 * "Move all articles to … and delete" (spec 04 §2.6 B): one transaction moves the articles through the
 * articles module, deletes the section and redirects its page to the target section in both languages.
 */
export class MoveArticlesAndDeleteSection {
  constructor(
    private readonly sections: SectionRepository,
    private readonly redirects: SlugRedirects,
    private readonly usage: ArticleTaxonomyUsage,
    private readonly audit: AuditLog,
    private readonly tx: TransactionRunner,
    private readonly pages: PageRevalidator,
    private readonly clock: ClockPort,
  ) {}

  async execute(actor: Actor, id: string, input: { toSectionId: string }): Promise<{ movedArticleCount: number }> {
    requirePermission(actor, "taxonomy");
    const articleIds = await this.tx.run(async () => {
      const section = await this.sections.findById(id);
      if (!section?.isLive) throw new SectionNotFoundError();
      const target = input.toSectionId === id ? null : await this.sections.findById(input.toSectionId);
      if (!target?.isLive) throw new InvalidMoveTargetError();
      const { articleIds } = await this.usage.moveSectionArticles({ fromSectionId: id, toSectionId: target.props.id });
      section.markDeleted(this.clock.now());
      await this.sections.save(section);
      await this.redirects.add("sections", section.props.slug, target.props.slug, actor.id);
      await this.audit.record({
        actorId: actor.id,
        action: "section_deleted",
        entityType: "section",
        entityId: id,
        details: { slug: section.props.slug, movedTo: target.props.id, movedArticleCount: articleIds.length },
      });
      return articleIds;
    });
    await this.pages.revalidate([CACHE_TAGS.sections, CACHE_TAGS.redirects, CACHE_TAGS.section(id), CACHE_TAGS.section(input.toSectionId), ...articleIds.map(CACHE_TAGS.article)]);
    return { movedArticleCount: articleIds.length };
  }
}
