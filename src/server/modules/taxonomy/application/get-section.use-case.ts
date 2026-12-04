import { requireAnyPermission, type Actor } from "@/server/platform/permissions/actor";
import type { SectionRepository } from "../domain/section-repository";
import { SectionNotFoundError } from "../domain/taxonomy-errors";
import { toSectionAdmin, type SectionAdmin } from "./admin-views";
import { READ_TAXONOMY } from "./permissions";
import type { ArticleTaxonomyUsage } from "./ports/article-taxonomy-usage.port";

export class GetSection {
  constructor(
    private readonly sections: SectionRepository,
    private readonly usage: ArticleTaxonomyUsage,
  ) {}

  async execute(actor: Actor, id: string): Promise<SectionAdmin> {
    requireAnyPermission(actor, READ_TAXONOMY);
    const section = await this.sections.findById(id);
    if (!section?.isLive) throw new SectionNotFoundError();
    return toSectionAdmin(section, await this.usage.sectionUsage(id));
  }
}
