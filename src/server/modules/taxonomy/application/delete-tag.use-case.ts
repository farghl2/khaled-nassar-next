import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import { CACHE_TAGS } from "@/server/platform/cache-revalidation/cache-tags";
import type { PageRevalidator } from "@/server/platform/cache-revalidation/page-revalidator.port";
import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { TransactionRunner } from "@/server/platform/database/transaction-runner.port";
import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import type { TagRepository } from "../domain/tag-repository";
import { TagNotFoundError } from "../domain/taxonomy-errors";
import type { ArticleTaxonomyUsage } from "./ports/article-taxonomy-usage.port";

/** Removes a tag from every article and deletes it; the row stays so its slug stays reserved (spec 04 §3.4). */
export class DeleteTag {
  constructor(
    private readonly tags: TagRepository,
    private readonly usage: ArticleTaxonomyUsage,
    private readonly audit: AuditLog,
    private readonly tx: TransactionRunner,
    private readonly pages: PageRevalidator,
    private readonly clock: ClockPort,
  ) {}

  async execute(actor: Actor, id: string): Promise<{ removedFromArticleCount: number }> {
    requirePermission(actor, "taxonomy");
    const articleIds = await this.tx.run(async () => {
      const tag = await this.tags.findById(id);
      if (!tag?.isLive) throw new TagNotFoundError();
      const { articleIds } = await this.usage.removeTagLinks({ tagId: id });
      tag.markDeleted(this.clock.now());
      await this.tags.save(tag);
      await this.audit.record({ actorId: actor.id, action: "tag_deleted", entityType: "tag", entityId: id, details: { slug: tag.props.slug, removedFromArticleCount: articleIds.length } });
      return articleIds;
    });
    await this.pages.revalidate([CACHE_TAGS.tag(id), CACHE_TAGS.tags, ...articleIds.map(CACHE_TAGS.article)]);
    return { removedFromArticleCount: articleIds.length };
  }
}
