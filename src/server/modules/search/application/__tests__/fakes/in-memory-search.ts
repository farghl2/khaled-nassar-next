import type { IndexedDocument, SearchableItem, SearchKind, SearchLanguage, StoredHit } from "../../../domain/search-document";
import type { IndexedEntry, SearchIndex, SearchQuery } from "../../../domain/search-index";
import type { SearchableContentSource } from "../../ports/searchable-content-source";
import type { HitImage, SearchHitImages, SearchQueryLog, SearchSectionNames } from "../../ports/search-ports";

const words = (text: string) => text.split(" ").filter(Boolean);

/** The index in memory: exact words (the last as a prefix), title and tags beat summary, summary beats body. */
export class InMemorySearchIndex implements SearchIndex {
  documents = new Map<string, IndexedDocument>();
  watermarks = new Map<SearchKind, Date>();

  private key(kind: SearchKind, sourceId: string, language: SearchLanguage) {
    return `${kind}:${sourceId}:${language}`;
  }

  async upsert(_id: string, document: IndexedDocument): Promise<void> {
    this.documents.set(this.key(document.kind, document.sourceId, document.language), structuredClone(document));
  }

  async remove(kind: SearchKind, sourceId: string, language?: SearchLanguage): Promise<number> {
    let removed = 0;
    for (const lang of language ? [language] : (["ar", "en"] as const)) if (this.documents.delete(this.key(kind, sourceId, lang))) removed += 1;
    return removed;
  }

  private filtered(query: Omit<SearchQuery, "words" | "page" | "pageSize">) {
    return [...this.documents.values()].filter(
      (doc) =>
        doc.language === query.language &&
        (!query.sectionId || doc.sectionId === query.sectionId) &&
        (!query.articleType || doc.articleType === query.articleType) &&
        (!query.since || doc.publishedAt >= query.since),
    );
  }

  async search(query: SearchQuery): Promise<{ items: StoredHit[]; total: number }> {
    const matches = (pool: string[], word: string, last: boolean) => pool.some((token) => token === word || (last && token.startsWith(word)));
    const scored = this.filtered(query).flatMap((doc) => {
      const strong = words(`${doc.normalized.title} ${doc.normalized.tags}`);
      const all = [...strong, ...words(doc.normalized.summary), ...words(doc.normalized.body)];
      const ok = query.words.every((word, index) => matches(all, word, index === query.words.length - 1));
      if (!ok) return [];
      const score = query.words.reduce((sum, word, index) => sum + (matches(strong, word, index === query.words.length - 1) ? 3 : matches(words(doc.normalized.summary), word, false) ? 2 : 1), 0);
      return [{ doc, score }];
    });
    scored.sort((a, b) => b.score - a.score || b.doc.publishedAt.getTime() - a.doc.publishedAt.getTime() || b.doc.sourceId.localeCompare(a.doc.sourceId));
    const start = (query.page - 1) * query.pageSize;
    return { items: scored.slice(start, start + query.pageSize).map(({ doc }) => hitOf(doc)), total: scored.length };
  }

  async closeMatches(query: Omit<SearchQuery, "page" | "pageSize" | "words"> & { text: string; limit: number }): Promise<StoredHit[]> {
    const wanted = words(query.text).map((word) => word.slice(0, 3));
    return this.filtered(query)
      .filter((doc) => words(doc.normalized.title).some((token) => wanted.some((prefix) => prefix.length === 3 && token.startsWith(prefix))))
      .slice(0, query.limit)
      .map(hitOf);
  }

  async entries(kind: SearchKind, language: SearchLanguage): Promise<IndexedEntry[]> {
    return [...this.documents.values()]
      .filter((doc) => doc.kind === kind && doc.language === language)
      .map((doc) => ({ sourceId: doc.sourceId, sourceUpdatedAt: doc.sourceUpdatedAt, normalizerVersion: doc.normalizerVersion }));
  }

  async watermark(kind: SearchKind): Promise<Date | null> {
    return this.watermarks.get(kind) ?? null;
  }

  async saveWatermark(kind: SearchKind, watermark: Date): Promise<void> {
    this.watermarks.set(kind, watermark);
  }
}

function hitOf(doc: IndexedDocument): StoredHit {
  return { kind: doc.kind, sourceId: doc.sourceId, title: doc.title, summary: doc.summary, path: doc.path, publishedAt: doc.publishedAt, articleType: doc.articleType, sectionId: doc.sectionId, imageMediaId: doc.imageMediaId };
}

/** A content module with items tests can publish, change and hide. */
export class StubContentSource implements SearchableContentSource {
  items = new Map<string, SearchableItem>();
  changes: { sourceId: string; changedAt: Date }[] = [];
  failOn: string | null = null;

  constructor(readonly kind: SearchKind) {}

  publish(item: SearchableItem): void {
    this.items.set(`${item.sourceId}:${item.language}`, item);
    this.changed(item.sourceId, item.updatedAt);
  }

  hide(sourceId: string, at: Date): void {
    for (const language of ["ar", "en"]) this.items.delete(`${sourceId}:${language}`);
    this.changed(sourceId, at);
  }

  /** One row per item, at its latest change, as the real adapters answer. */
  private changed(sourceId: string, at: Date): void {
    this.changes = [...this.changes.filter((change) => change.sourceId !== sourceId), { sourceId, changedAt: at }];
  }

  async changedSince(since: Date, limit: number) {
    return this.changes
      .filter((change) => change.changedAt > since)
      .sort((a, b) => a.changedAt.getTime() - b.changedAt.getTime() || a.sourceId.localeCompare(b.sourceId))
      .slice(0, limit);
  }

  async get(sourceId: string, language: SearchLanguage): Promise<SearchableItem | null> {
    if (this.failOn === sourceId) throw new Error("source down");
    return this.items.get(`${sourceId}:${language}`) ?? null;
  }

  async listPublic(language: SearchLanguage, after: string | null, limit: number) {
    return [...this.items.values()]
      .filter((item) => item.language === language && (!after || item.sourceId > after))
      .sort((a, b) => a.sourceId.localeCompare(b.sourceId))
      .slice(0, limit)
      .map((item) => ({ sourceId: item.sourceId, updatedAt: item.updatedAt }));
  }
}

export class FixedSectionNames implements SearchSectionNames {
  constructor(private readonly map: Record<string, string> = {}) {}

  async names(): Promise<Map<string, string>> {
    return new Map(Object.entries(this.map));
  }
}

export class FixedHitImages implements SearchHitImages {
  constructor(private readonly map: Record<string, HitImage> = {}) {}

  async forIds(ids: readonly string[]): Promise<Map<string, HitImage>> {
    return new Map(ids.flatMap((id) => (this.map[id] ? [[id, this.map[id]] as const] : [])));
  }
}

export class RecordingSearchLog implements SearchQueryLog {
  entries: { id: string; term: string; language: SearchLanguage; resultsCount: number; searchedAt: Date }[] = [];

  async record(entry: { id: string; term: string; language: SearchLanguage; resultsCount: number; searchedAt: Date }): Promise<void> {
    this.entries.push(entry);
  }

  async deleteBefore(cutoff: Date): Promise<number> {
    const before = this.entries.length;
    this.entries = this.entries.filter((entry) => entry.searchedAt >= cutoff);
    return before - this.entries.length;
  }
}

let counter = 0;

/** A public article in one language. */
export function item(overrides: Partial<SearchableItem> = {}): SearchableItem {
  counter += 1;
  return {
    sourceId: `00000000-0000-7000-8000-${String(counter).padStart(12, "0")}`,
    language: "ar",
    title: "عنوان",
    summary: "",
    bodyText: "",
    sectionId: null,
    articleType: "news",
    tagNames: [],
    publishedAt: new Date("2026-12-01T10:00:00Z"),
    path: `/ar/articles/a-${counter}`,
    imageMediaId: null,
    updatedAt: new Date("2026-12-01T10:00:00Z"),
    ...overrides,
  };
}
