import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import { CACHE_TAGS } from "@/server/platform/cache-revalidation/cache-tags";
import type { PageRevalidator } from "@/server/platform/cache-revalidation/page-revalidator.port";
import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { TransactionRunner } from "@/server/platform/database/transaction-runner.port";
import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import type { TagRepository } from "../domain/tag-repository";
import { TagNotFoundError } from "../domain/taxonomy-errors";
import { toTagAdmin, type TagAdmin } from "./admin-views";
import type { ArticleTaxonomyUsage } from "./ports/article-taxonomy-usage.port";
import type { SlugRedirects } from "./ports/slug-redirects.port";

/**
 * Merges a duplicate tag into the one to keep (A-TAX-02, spec 04 §4): articles move to the kept tag, the
 * merged tag's URL redirects to it in both languages, and earlier merges are re-pointed. One transaction;
 * can't be undone.
 */
export class MergeTags {
  constructor(
    private readonly tags: TagRepository,
    private readonly redirects: SlugRedirects,
    private readonly usage: ArticleTaxonomyUsage,
    private readonly audit: AuditLog,
    private readonly tx: TransactionRunner,
    private readonly pages: PageRevalidator,
    private readonly clock: ClockPort,
  ) {}

  async execute(actor: Actor, input: { mergeTagId: string; keepTagId: string }): Promise<{ keptTag: TagAdmin; movedArticleCount: number }> {
    requirePermission(actor, "taxonomy");
    const { kept, merged, articleIds } = await this.tx.run(async () => {
      const [merged, kept] = await Promise.all([this.tags.findById(input.mergeTagId), this.tags.findById(input.keepTagId)]);
      if (!merged || !kept) throw new TagNotFoundError();
      merged.mergeInto(kept, this.clock.now());
      const { articleIds } = await this.usage.moveTagLinks({ fromTagId: merged.props.id, toTagId: kept.props.id });
      await this.tags.repointMerged(merged.props.id, kept.props.id);
      await this.tags.save(merged);
      await this.tags.save(kept);
      await this.redirects.add("tags", merged.props.slug, kept.props.slug, actor.id);
      await this.audit.record({
        actorId: actor.id,
        action: "tags_merged",
        entityType: "tag",
        entityId: merged.props.id,
        details: { keptTagId: kept.props.id, movedArticleCount: articleIds.length },
      });
      return { kept, merged, articleIds };
    });
    await this.pages.revalidate([CACHE_TAGS.tag(kept.props.id), CACHE_TAGS.tag(merged.props.id), CACHE_TAGS.tags, CACHE_TAGS.redirects, ...articleIds.map(CACHE_TAGS.article)]);
    const keptTag = toTagAdmin(kept, (await this.usage.tagUsage([kept.props.id])).get(kept.props.id));
    return { keptTag, movedArticleCount: articleIds.length };
  }
}
