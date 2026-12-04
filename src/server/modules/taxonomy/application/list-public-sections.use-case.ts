import type { SectionRepository } from "../domain/section-repository";
import type { ArticleTaxonomyUsage } from "./ports/article-taxonomy-usage.port";
import { toSectionView, type PublicSection } from "./taxonomy-views";

/** Live sections in menu order, each saying whether it has published articles in the language (spec 04 §2.8, §2.10). */
export class ListPublicSections {
  constructor(
    private readonly sections: SectionRepository,
    private readonly usage: ArticleTaxonomyUsage,
  ) {}

  async execute(input: { language: "ar" | "en" }): Promise<PublicSection[]> {
    const [live, counts] = await Promise.all([this.sections.findLive(), this.usage.sectionUsageAll()]);
    return live.map((section) => ({
      ...toSectionView(section),
      hasArticles: (counts.get(section.props.id)?.published[input.language] ?? 0) > 0,
    }));
  }
}
