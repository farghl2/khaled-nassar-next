import type { Section } from "../../../domain/section";
import type { SectionRepository } from "../../../domain/section-repository";
import type { Tag } from "../../../domain/tag";
import type { TagListFilter, TagPageRequest, TagRepository, TagSuggestionMatch } from "../../../domain/tag-repository";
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
  async repointMerged(fromId: string, toId: string) {
    for (const tag of this.rows.values()) if (tag.props.mergedIntoId === fromId) tag.props = { ...tag.props, mergedIntoId: toId };
  }
  async findAllLive(filter: TagListFilter) {
    return [...this.rows.values()].filter((t) => t.isLive && (!filter.kind || t.props.kind === filter.kind) && (!filter.q || t.props.searchText.includes(filter.q)));
  }
  async listLive(request: TagPageRequest) {
    const all = (await this.findAllLive(request)).sort((a, b) =>
      request.sort === "newest" ? b.props.createdAt.getTime() - a.props.createdAt.getTime() || b.props.id.localeCompare(a.props.id) : a.props.nameEn.localeCompare(b.props.nameEn),
    );
    const start = (request.page - 1) * request.pageSize;
    return { items: all.slice(start, start + request.pageSize), total: all.length };
  }
  /** Word start = a word of the search text starts with q; otherwise "similar" = contains q. */
  async suggest(q: string, limit: number, excludeIds: readonly string[]): Promise<TagSuggestionMatch[]> {
    return [...this.rows.values()]
      .filter((t) => t.isLive && !excludeIds.includes(t.props.id) && t.props.searchText.includes(q))
      .map((tag) => ({ tag, startsWord: tag.props.searchText.split(/[\s-]+/).some((word) => word.startsWith(q)), similarity: 0.5 }))
      .sort((a, b) => Number(b.startsWord) - Number(a.startsWord))
      .slice(0, limit);
  }
}

/** Article counts set by the test; the write methods record what they were asked to do. */
export class InMemoryArticleTaxonomyUsage implements ArticleTaxonomyUsage {
  sections = new Map<string, ArticleCounts>();
  tags = new Map<string, ArticleCounts>();
  calls: string[] = [];
  /** Article ids the write methods report as changed. */
  affected: string[] = [];
  failNextWrite = false;

  private write(call: string) {
    this.calls.push(call);
    if (this.failNextWrite) {
      this.failNextWrite = false;
      throw new Error("articles module failed");
    }
    return { articleIds: [...this.affected] };
  }

  async sectionUsage(sectionId: string) {
    return this.sections.get(sectionId) ?? NO_ARTICLES;
  }
  async sectionUsageAll() {
    return new Map(this.sections);
  }
  async tagUsage(tagIds: readonly string[]) {
    return new Map(tagIds.flatMap((id) => (this.tags.has(id) ? [[id, this.tags.get(id)!] as const] : [])));
  }
  lastPublished = { section: new Map<string, Date>(), tag: new Map<string, Date>() };
  async lastPublishedAt(kind: "section" | "tag") {
    return new Map(this.lastPublished[kind]);
  }
  async moveTagLinks(input: { fromTagId: string; toTagId: string }) {
    return this.write(`moveTagLinks:${input.fromTagId}->${input.toTagId}`);
  }
  async removeTagLinks(input: { tagId: string }) {
    return this.write(`removeTagLinks:${input.tagId}`);
  }
  async moveSectionArticles(input: { fromSectionId: string; toSectionId: string }) {
    return this.write(`moveSectionArticles:${input.fromSectionId}->${input.toSectionId}`);
  }
}

/** Redirect pairs per kind, as "old -> new"; reserved means some redirect starts at the slug. */
export class InMemorySlugRedirects {
  redirects: { kind: string; from: string; to: string }[] = [];

  async add(kind: string, oldSlug: string, newSlug: string): Promise<void> {
    this.redirects = this.redirects.filter((r) => !(r.kind === kind && r.from === newSlug));
    for (const r of this.redirects) if (r.kind === kind && r.to === oldSlug) r.to = newSlug;
    this.redirects = this.redirects.filter((r) => !(r.kind === kind && r.from === oldSlug));
    this.redirects.push({ kind, from: oldSlug, to: newSlug });
  }

  async isReserved(kind: string, slug: string, currentSlug?: string): Promise<boolean> {
    const redirect = this.redirects.find((r) => r.kind === kind && r.from === slug);
    return Boolean(redirect && redirect.to !== currentSlug);
  }
}
