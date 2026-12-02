import { requireAnyPermission, type Actor } from "@/server/platform/permissions/actor";
import type { SectionRepository } from "../domain/section-repository";
import { toSectionAdmin, type SectionAdmin } from "./admin-views";
import { READ_TAXONOMY } from "./permissions";
import type { ArticleTaxonomyUsage } from "./ports/article-taxonomy-usage.port";

/** Live sections in menu order, with article counts (dashboard list and the editor's section picker). */
export class ListSections {
  constructor(
    private readonly sections: SectionRepository,
    private readonly usage: ArticleTaxonomyUsage,
  ) {}

  async execute(actor: Actor): Promise<SectionAdmin[]> {
    requireAnyPermission(actor, READ_TAXONOMY);
    const [live, counts] = await Promise.all([this.sections.findLive(), this.usage.sectionUsageAll()]);
    return live.map((section) => toSectionAdmin(section, counts.get(section.props.id)));
  }
}
