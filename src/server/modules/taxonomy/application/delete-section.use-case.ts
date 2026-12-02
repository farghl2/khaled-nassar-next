import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import { CACHE_TAGS } from "@/server/platform/cache-revalidation/cache-tags";
import type { PageRevalidator } from "@/server/platform/cache-revalidation/page-revalidator.port";
import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { TransactionRunner } from "@/server/platform/database/transaction-runner.port";
import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import type { SectionRepository } from "../domain/section-repository";
import { SectionHasArticlesError, SectionNotFoundError } from "../domain/taxonomy-errors";
import { toAdminCount } from "./admin-views";
import type { ArticleTaxonomyUsage } from "./ports/article-taxonomy-usage.port";

/** Deletes a section with no articles in any state; the row stays so its slug stays reserved (A-TAX-01). */
export class DeleteSection {
  constructor(
    private readonly sections: SectionRepository,
    private readonly usage: ArticleTaxonomyUsage,
    private readonly audit: AuditLog,
    private readonly tx: TransactionRunner,
    private readonly pages: PageRevalidator,
    private readonly clock: ClockPort,
  ) {}

  async execute(actor: Actor, id: string): Promise<void> {
    requirePermission(actor, "taxonomy");
    await this.tx.run(async () => {
      const section = await this.sections.findById(id);
      if (!section?.isLive) throw new SectionNotFoundError();
      const counts = await this.usage.sectionUsage(id);
      if (counts.total > 0) throw new SectionHasArticlesError(toAdminCount(counts));
      section.markDeleted(this.clock.now());
      await this.sections.save(section);
      await this.audit.record({ actorId: actor.id, action: "section_deleted", entityType: "section", entityId: id, details: { slug: section.props.slug } });
    });
    await this.pages.revalidate([CACHE_TAGS.sections, CACHE_TAGS.section(id)]);
  }
}
