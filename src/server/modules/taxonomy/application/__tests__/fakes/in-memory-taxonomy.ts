import type { Section } from "../../../domain/section";
import type { SectionRepository } from "../../../domain/section-repository";
import type { Tag } from "../../../domain/tag";
import type { TagRepository } from "../../../domain/tag-repository";
import { NO_ARTICLES, type ArticleCounts, type ArticleTaxonomyUsage } from "../../ports/article-taxonomy-usage.port";

export class InMemorySectionRepository implements SectionRepository {
  rows = new Map<string, Section>();

  async findById(id: string) {
    return this.rows.get(id) ?? null;
  }
  async findBySlug(slug: string) {
    return [...this.rows.values()].find((s) => s.props.slug === slug) ?? null;
  }
  async findLive() {
    return [...this.rows.values()]
      .filter((s) => s.isLive)
      .sort((a, b) => a.props.menuPosition - b.props.menuPosition || a.props.nameEn.localeCompare(b.props.nameEn));
  }
  async slugExists(slug: string, excludeId?: string) {
    return [...this.rows.values()].some((s) => s.props.slug === slug && s.props.id !== excludeId);
  }
  async findLiveIdByNameKey(language: "ar" | "en", key: string, excludeId?: string) {
    const field = language === "ar" ? "nameArKey" : "nameEnKey";
    return [...this.rows.values()].find((s) => s.isLive && s.props[field] === key && s.props.id !== excludeId)?.props.id ?? null;
  }
  async nextMenuPosition() {
    return Math.max(0, ...(await this.findLive()).map((s) => s.props.menuPosition)) + 1;
  }
  async save(section: Section) {
    this.rows.set(section.props.id, section);
  }
  async saveOrder(sections: readonly Section[]) {
    sections.forEach((s) => this.rows.set(s.props.id, s));
  }
}

export class InMemoryTagRepository implements TagRepository {
  rows = new Map<string, Tag>();

  async findById(id: string) {
    return this.rows.get(id) ?? null;
  }
  async findByIds(ids: readonly string[]) {
    return ids.flatMap((id) => (this.rows.has(id) ? [this.rows.get(id)!] : []));
  }
  async findBySlug(slug: string) {
    return [...this.rows.values()].find((t) => t.props.slug === slug) ?? null;
  }
  async slugExists(slug: string, excludeId?: string) {
    return [...this.rows.values()].some((t) => t.props.slug === slug && t.props.id !== excludeId);
  }
  async findLiveIdByNameKey(language: "ar" | "en", key: string, excludeId?: string) {
    const field = language === "ar" ? "nameArKey" : "nameEnKey";
    return [...this.rows.values()].find((t) => t.isLive && t.props[field] === key && t.props.id !== excludeId)?.props.id ?? null;
  }
  async save(tag: Tag) {
    this.rows.set(tag.props.id, tag);
  }
}

/** Article counts set by the test; the write methods record what they were asked to do. */
export class InMemoryArticleTaxonomyUsage implements ArticleTaxonomyUsage {
  sections = new Map<string, ArticleCounts>();
  tags = new Map<string, ArticleCounts>();
  calls: string[] = [];

  async sectionUsage(sectionId: string) {
    return this.sections.get(sectionId) ?? NO_ARTICLES;
  }
  async sectionUsageAll() {
    return new Map(this.sections);
  }
  async tagUsage(tagIds: readonly string[]) {
    return new Map(tagIds.flatMap((id) => (this.tags.has(id) ? [[id, this.tags.get(id)!] as const] : [])));
  }
  async lastPublishedAt() {
    return new Map<string, Date>();
  }
  async moveTagLinks(input: { fromTagId: string; toTagId: string }) {
    this.calls.push(`moveTagLinks:${input.fromTagId}->${input.toTagId}`);
    return { articleIds: [] };
  }
  async removeTagLinks(input: { tagId: string }) {
    this.calls.push(`removeTagLinks:${input.tagId}`);
    return { articleIds: [] };
  }
  async moveSectionArticles(input: { fromSectionId: string; toSectionId: string }) {
    this.calls.push(`moveSectionArticles:${input.fromSectionId}->${input.toSectionId}`);
    return { articleIds: [] };
  }
}
