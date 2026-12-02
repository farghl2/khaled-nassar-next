import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import { CACHE_TAGS } from "@/server/platform/cache-revalidation/cache-tags";
import type { PageRevalidator } from "@/server/platform/cache-revalidation/page-revalidator.port";
import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { TransactionRunner } from "@/server/platform/database/transaction-runner.port";
import type { IdGenerator } from "@/server/platform/ids/id-generator.port";
import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import { Section } from "../domain/section";
import type { SectionRepository } from "../domain/section-repository";
import { toSectionAdmin, type SectionAdmin } from "./admin-views";
import type { ArticleTaxonomyUsage } from "./ports/article-taxonomy-usage.port";
import type { SlugRedirects } from "./ports/slug-redirects.port";
import { assertSectionNamesFree } from "./section-names";
import { assertSlugFree } from "./slug-availability";

export type CreateSectionInput = {
  nameAr: string;
  nameEn: string;
  descriptionAr?: string | null;
  descriptionEn?: string | null;
  slug: string;
};

/** Adds a section at the end of the menu order (A-TAX-01, spec 04 §4). */
export class CreateSection {
  constructor(
    private readonly sections: SectionRepository,
    private readonly redirects: SlugRedirects,
    private readonly usage: ArticleTaxonomyUsage,
    private readonly audit: AuditLog,
    private readonly tx: TransactionRunner,
    private readonly pages: PageRevalidator,
    private readonly clock: ClockPort,
    private readonly ids: IdGenerator,
  ) {}

  async execute(actor: Actor, input: CreateSectionInput): Promise<SectionAdmin> {
    requirePermission(actor, "taxonomy");
    const section = await this.tx.run(async () => {
      const created = Section.create({ id: this.ids.newId(), ...input, menuPosition: await this.sections.nextMenuPosition(), now: this.clock.now() });
      await assertSectionNamesFree(this.sections, created);
      await assertSlugFree("sections", created.props.slug, this.sections, this.redirects);
      await this.sections.save(created);
      await this.audit.record({ actorId: actor.id, action: "section_created", entityType: "section", entityId: created.props.id, details: { slug: created.props.slug } });
      return created;
    });
    await this.pages.revalidate([CACHE_TAGS.sections]);
    return toSectionAdmin(section, await this.usage.sectionUsage(section.props.id));
  }
}
