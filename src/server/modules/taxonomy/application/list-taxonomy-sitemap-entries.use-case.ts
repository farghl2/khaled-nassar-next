import type { SectionRepository } from "../domain/section-repository";
import type { TagRepository } from "../domain/tag-repository";
import type { ArticleTaxonomyUsage } from "./ports/article-taxonomy-usage.port";

export type SitemapEntry = { path: string; lastModified: Date };

/**
 * Section and tag pages for the general sitemap (T-SEO-01): only live ones with at least one published
 * article in the language (spec 04 §2.10), dated by their latest article. The sitemap route is built with
 * the article sitemaps.
 */
export class ListTaxonomySitemapEntries {
  constructor(
    private readonly sections: SectionRepository,
    private readonly tags: TagRepository,
    private readonly usage: ArticleTaxonomyUsage,
  ) {}

  async execute(input: { language: "ar" | "en" }): Promise<SitemapEntry[]> {
    const [sectionDates, tagDates] = await Promise.all([this.usage.lastPublishedAt("section", input.language), this.usage.lastPublishedAt("tag", input.language)]);
    const [sections, tags] = await Promise.all([this.sections.findLive(), this.tags.findByIds([...tagDates.keys()])]);
    const entries: SitemapEntry[] = [];
    for (const section of sections) {
      const date = sectionDates.get(section.props.id);
      if (date) entries.push({ path: `/${input.language}/sections/${section.props.slug}`, lastModified: date });
    }
    for (const tag of tags) {
      const date = tagDates.get(tag.props.id);
      if (tag.isLive && date) entries.push({ path: `/${input.language}/tags/${tag.props.slug}`, lastModified: date });
    }
    return entries;
  }
}
