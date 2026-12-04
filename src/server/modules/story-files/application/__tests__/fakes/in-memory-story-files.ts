import { normalizeArabic } from "@/server/platform/text/normalize-arabic";
import type { KeyQuestion } from "../../../domain/key-question";
import type { KeyQuestionRepository, StoryFileListFilter, StoryFileRepository, TimelineEventRepository } from "../../../domain/repositories";
import type { StoryFile } from "../../../domain/story-file";
import type { LinkedArticleFacts } from "../../../domain/timeline";
import type { TimelineEvent } from "../../../domain/timeline-event";
import type { ImageSummary, LinkedArticles, MediaCheck, PublicRefresh, SearchEngines, StoryFileMedia, StoryFileRedirects } from "../../ports/story-file-ports";

const ORDER = { active: 0, draft: 1, closed: 2 } as const;

export class InMemoryStoryFileRepository implements StoryFileRepository {
  rows = new Map<string, StoryFile>();

  async findById(id: string) {
    return this.rows.get(id) ?? null;
  }
  async findBySlug(slug: string) {
    return [...this.rows.values()].find((f) => f.props.slug === slug) ?? null;
  }
  async findByIds(ids: readonly string[]) {
    return ids.flatMap((id) => (this.rows.has(id) ? [this.rows.get(id)!] : []));
  }
  async list(filter: StoryFileListFilter) {
    const needle = filter.text ? normalizeArabic(filter.text) : "";
    const matching = [...this.rows.values()]
      .filter((f) => !filter.status || f.props.status === filter.status)
      .filter((f) => !needle || [f.props.nameAr, f.props.nameEn, f.props.slug].some((v) => v && normalizeArabic(v).includes(needle)))
      .sort((a, b) => ORDER[a.props.status] - ORDER[b.props.status] || b.props.updatedAt.getTime() - a.props.updatedAt.getTime());
    const start = (filter.page - 1) * filter.pageSize;
    return { items: matching.slice(start, start + filter.pageSize), total: matching.length };
  }
  async listPublic() {
    return [...this.rows.values()].filter((f) => f.props.status !== "draft");
  }
  async slugExists(slug: string, excludeId?: string) {
    return [...this.rows.values()].some((f) => f.props.slug === slug && f.props.id !== excludeId);
  }
  async countActive() {
    return [...this.rows.values()].filter((f) => f.props.status === "active").length;
  }
  async save(file: StoryFile) {
    this.rows.set(file.props.id, file);
  }
  async delete(id: string) {
    this.rows.delete(id);
  }
}

export class InMemoryTimelineEventRepository implements TimelineEventRepository {
  rows = new Map<string, TimelineEvent>();

  async findById(id: string) {
    return this.rows.get(id) ?? null;
  }
  async listForFile(storyFileId: string) {
    return this.listForFiles([storyFileId]);
  }
  async listForFiles(storyFileIds: readonly string[]) {
    return [...this.rows.values()].filter((e) => storyFileIds.includes(e.props.storyFileId));
  }
  async findLinked(articleId: string) {
    return [...this.rows.values()].filter((e) => e.props.articleId === articleId);
  }
  async save(event: TimelineEvent) {
    const duplicate = [...this.rows.values()].some(
      (e) => e.props.id !== event.props.id && e.props.articleId && e.props.articleId === event.props.articleId && e.props.storyFileId === event.props.storyFileId,
    );
    if (duplicate) throw new Error("UNIQUE (story_file_id, article_id)");
    this.rows.set(event.props.id, event);
  }
  async savePositions(events: readonly TimelineEvent[]) {
    events.forEach((e) => this.rows.set(e.props.id, e));
  }
  async delete(id: string) {
    this.rows.delete(id);
  }
  async deleteLinked(articleId: string, storyFileIds: readonly string[]) {
    for (const [id, e] of this.rows) if (e.props.articleId === articleId && storyFileIds.includes(e.props.storyFileId)) this.rows.delete(id);
  }
  /** Cascade of a deleted file, as the foreign key does. */
  removeFile(storyFileId: string) {
    for (const [id, e] of this.rows) if (e.props.storyFileId === storyFileId) this.rows.delete(id);
  }
}

export class InMemoryKeyQuestionRepository implements KeyQuestionRepository {
  rows = new Map<string, KeyQuestion>();

  async findById(id: string) {
    return this.rows.get(id) ?? null;
  }
  async listForFile(storyFileId: string) {
    return [...this.rows.values()].filter((q) => q.props.storyFileId === storyFileId).sort((a, b) => a.props.position - b.props.position);
  }
  async countForFile(storyFileId: string) {
    return (await this.listForFile(storyFileId)).length;
  }
  async save(question: KeyQuestion) {
    this.rows.set(question.props.id, question);
  }
  async saveOrder(questions: readonly KeyQuestion[]) {
    questions.forEach((q) => this.rows.set(q.props.id, q));
  }
  async delete(id: string) {
    this.rows.delete(id);
  }
}

export class FakeStoryFileMedia implements StoryFileMedia {
  checks = new Map<string, MediaCheck>();
  usage = new Map<string, string[]>();

  async checkImage(mediaId: string): Promise<MediaCheck> {
    return this.checks.get(mediaId) ?? { ok: true, warnings: [] };
  }
  async recordImage(storyFileId: string, mediaIds: readonly string[]) {
    this.usage.set(storyFileId, [...mediaIds]);
  }
  async summaries(mediaIds: readonly string[]) {
    return new Map<string, ImageSummary>(
      mediaIds.map((id) => [id, { id, url: `https://media.test/${id}.jpg`, width: 1600, height: 900, altAr: null, altEn: null, credit: "Test", dominantColor: null }]),
    );
  }
}

export class InMemoryStoryFileRedirects implements StoryFileRedirects {
  /** from slug → to slug */
  rows = new Map<string, string>();

  async add(oldSlug: string, newSlug: string) {
    for (const [from, to] of this.rows) if (to === oldSlug) this.rows.set(from, newSlug);
    this.rows.delete(newSlug);
    this.rows.set(oldSlug, newSlug);
  }
  async isReserved(slug: string, currentSlug?: string) {
    const to = this.rows.get(slug);
    return to !== undefined && to !== currentSlug;
  }
  async find(path: string) {
    const match = /^\/(ar|en)\/files\/(.+)$/.exec(path);
    const to = match ? this.rows.get(match[2]!) : undefined;
    return match && to ? `/${match[1]}/files/${to}` : null;
  }
}

export class FakeLinkedArticles implements LinkedArticles {
  articles = new Map<string, LinkedArticleFacts>();
  /** storyFileId → article ids */
  links = new Map<string, string[]>();

  async facts(articleIds: readonly string[]) {
    return new Map(articleIds.flatMap((id) => (this.articles.has(id) ? [[id, this.articles.get(id)!] as const] : [])));
  }
  async linkedArticleIds(storyFileIds: readonly string[]) {
    return new Map(storyFileIds.map((id) => [id, this.links.get(id) ?? []]));
  }
  async removeAllLinks(storyFileId: string) {
    this.links.delete(storyFileId);
  }
}

export class RecordingRefresh implements PublicRefresh {
  tags: string[] = [];
  ok = true;

  async refresh(tags: readonly string[]) {
    this.tags.push(...tags);
    return { ok: this.ok };
  }
}

export class RecordingSearchEngines implements SearchEngines {
  urls: string[] = [];

  async submit(urls: readonly string[]) {
    this.urls.push(...urls);
  }
}

/** A published article, as the articles module would describe it. */
export function publishedArticle(id: string, languages: ("ar" | "en")[], firstPublishedAt = new Date("2026-12-03T09:00:00Z")): LinkedArticleFacts {
  return {
    articleId: id,
    slug: `article-${id}`,
    archived: false,
    translations: (["ar", "en"] as const).map((language) => {
      const published = languages.includes(language);
      return { language, status: published ? "published" : "draft", published, title: `${language} title ${id}`, firstPublishedAt: published ? firstPublishedAt : null };
    }),
  };
}
