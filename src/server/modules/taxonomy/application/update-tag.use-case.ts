import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import { CACHE_TAGS } from "@/server/platform/cache-revalidation/cache-tags";
import type { PageRevalidator } from "@/server/platform/cache-revalidation/page-revalidator.port";
import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { TransactionRunner } from "@/server/platform/database/transaction-runner.port";
import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import type { TagChanges } from "../domain/tag";
import type { TagRepository } from "../domain/tag-repository";
import { TagNotFoundError } from "../domain/taxonomy-errors";
import { toTagAdmin, type TagAdmin } from "./admin-views";
import type { ArticleTaxonomyUsage } from "./ports/article-taxonomy-usage.port";
import type { SlugRedirects } from "./ports/slug-redirects.port";
import { assertSlugFree } from "./slug-availability";
import { assertTagNamesFree } from "./tag-names";

/**
 * Edits a tag; a new slug redirects the old one (spec 04 §2.5). Revalidating `tag:{id}` also refreshes
 * the article pages that show the tag, which carry the same cache tag (spec 04 §2.12).
 */
export class UpdateTag {
  constructor(
    private readonly tags: TagRepository,
    private readonly redirects: SlugRedirects,
    private readonly usage: ArticleTaxonomyUsage,
    private readonly audit: AuditLog,
    private readonly tx: TransactionRunner,
    private readonly pages: PageRevalidator,
    private readonly clock: ClockPort,
  ) {}

  async execute(actor: Actor, id: string, changes: TagChanges): Promise<TagAdmin> {
    requirePermission(actor, "taxonomy");
    let slugChanged = false;
    const tag = await this.tx.run(async () => {
      const found = await this.tags.findById(id);
      if (!found?.isLive) throw new TagNotFoundError();
      const before = { ...found.props };
      const { slugChange } = found.update(changes, this.clock.now());
      await assertTagNamesFree(this.tags, found);
      if (slugChange) {
        await assertSlugFree("tags", slugChange.to, this.tags, this.redirects, { id, currentSlug: slugChange.from });
        await this.redirects.add("tags", slugChange.from, slugChange.to, actor.id);
        slugChanged = true;
      }
      await this.tags.save(found);
      const diff = Object.fromEntries(
        (["slug", "kind", "nameAr", "nameEn", "wikidataId"] as const)
          .filter((key) => before[key] !== found.props[key])
          .map((key) => [key, { from: before[key], to: found.props[key] }]),
      );
      await this.audit.record({ actorId: actor.id, action: "tag_updated", entityType: "tag", entityId: id, details: diff });
      return found;
    });
    await this.pages.revalidate([CACHE_TAGS.tag(id), CACHE_TAGS.tags, ...(slugChanged ? [CACHE_TAGS.redirects] : [])]);
    return toTagAdmin(tag, (await this.usage.tagUsage([id])).get(id));
  }
}
