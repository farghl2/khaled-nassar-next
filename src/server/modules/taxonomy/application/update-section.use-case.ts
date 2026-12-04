import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import { CACHE_TAGS } from "@/server/platform/cache-revalidation/cache-tags";
import type { PageRevalidator } from "@/server/platform/cache-revalidation/page-revalidator.port";
import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { TransactionRunner } from "@/server/platform/database/transaction-runner.port";
import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import type { SectionChanges } from "../domain/section";
import type { SectionRepository } from "../domain/section-repository";
import { SectionNotFoundError } from "../domain/taxonomy-errors";
import { toSectionAdmin, type SectionAdmin } from "./admin-views";
import type { ArticleTaxonomyUsage } from "./ports/article-taxonomy-usage.port";
import type { SlugRedirects } from "./ports/slug-redirects.port";
import { assertSectionNamesFree } from "./section-names";
import { assertSlugFree } from "./slug-availability";

/** Edits names, descriptions or the slug; a new slug redirects the old one in both languages (spec 04 §2.5). */
export class UpdateSection {
  constructor(
    private readonly sections: SectionRepository,
    private readonly redirects: SlugRedirects,
    private readonly usage: ArticleTaxonomyUsage,
    private readonly audit: AuditLog,
    private readonly tx: TransactionRunner,
    private readonly pages: PageRevalidator,
    private readonly clock: ClockPort,
  ) {}

  async execute(actor: Actor, id: string, changes: SectionChanges): Promise<SectionAdmin> {
    requirePermission(actor, "taxonomy");
    let slugChanged = false;
    const section = await this.tx.run(async () => {
      const found = await this.sections.findById(id);
      if (!found?.isLive) throw new SectionNotFoundError();
      const before = { ...found.props };
      const { slugChange } = found.update(changes, this.clock.now());
      await assertSectionNamesFree(this.sections, found);
      if (slugChange) {
        await assertSlugFree("sections", slugChange.to, this.sections, this.redirects, { id, currentSlug: slugChange.from });
        await this.redirects.add("sections", slugChange.from, slugChange.to, actor.id);
        slugChanged = true;
      }
      await this.sections.save(found);
      const diff = Object.fromEntries(
        (["slug", "nameAr", "nameEn", "descriptionAr", "descriptionEn"] as const)
          .filter((key) => before[key] !== found.props[key])
          .map((key) => [key, { from: before[key], to: found.props[key] }]),
      );
      await this.audit.record({ actorId: actor.id, action: "section_updated", entityType: "section", entityId: id, details: diff });
      return found;
    });
    await this.pages.revalidate([CACHE_TAGS.sections, CACHE_TAGS.section(id), ...(slugChanged ? [CACHE_TAGS.redirects] : [])]);
    return toSectionAdmin(section, await this.usage.sectionUsage(id));
  }
}
