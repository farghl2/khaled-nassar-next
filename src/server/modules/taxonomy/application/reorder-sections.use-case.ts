import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import { CACHE_TAGS } from "@/server/platform/cache-revalidation/cache-tags";
import type { PageRevalidator } from "@/server/platform/cache-revalidation/page-revalidator.port";
import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { TransactionRunner } from "@/server/platform/database/transaction-runner.port";
import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import { Section } from "../domain/section";
import type { SectionRepository } from "../domain/section-repository";
import { toSectionAdmin, type SectionAdmin } from "./admin-views";
import type { ArticleTaxonomyUsage } from "./ports/article-taxonomy-usage.port";

/** Saves the menu order of every live section at once (A-TAX-01). */
export class ReorderSections {
  constructor(
    private readonly sections: SectionRepository,
    private readonly usage: ArticleTaxonomyUsage,
    private readonly audit: AuditLog,
    private readonly tx: TransactionRunner,
    private readonly pages: PageRevalidator,
    private readonly clock: ClockPort,
  ) {}

  async execute(actor: Actor, input: { sectionIds: readonly string[] }): Promise<SectionAdmin[]> {
    requirePermission(actor, "taxonomy");
    await this.tx.run(async () => {
      const live = await this.sections.findLive();
      Section.reorder(live, input.sectionIds, this.clock.now());
      await this.sections.saveOrder(live);
      await this.audit.record({ actorId: actor.id, action: "sections_reordered", entityType: "section", details: { order: [...input.sectionIds] } });
    });
    await this.pages.revalidate([CACHE_TAGS.sections]);
    const [live, counts] = await Promise.all([this.sections.findLive(), this.usage.sectionUsageAll()]);
    return live.map((section) => toSectionAdmin(section, counts.get(section.props.id)));
  }
}
