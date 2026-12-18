import type { IdGenerator } from "@/server/platform/ids/id-generator.port";
import { NORMALIZER_VERSION, normalizeForSearch } from "../domain/normalize-for-search";
import type { SearchKind, SearchLanguage } from "../domain/search-document";
import type { SearchIndex } from "../domain/search-index";
import type { SearchableContentSource } from "./ports/searchable-content-source";

/** Bodies are long; the index needs words, not every word of a 20,000-word long read. */
const MAX_BODY_CHARACTERS = 60_000;

/**
 * Indexes one item in one language from its source (spec 09 §4): upsert when public, remove when not.
 * Called by the sync job and the re-index command.
 */
export class IndexSearchDocument {
  private readonly sources: Map<SearchKind, SearchableContentSource>;

  constructor(
    sources: readonly SearchableContentSource[],
    private readonly index: SearchIndex,
    private readonly ids: IdGenerator,
  ) {
    this.sources = new Map(sources.map((source) => [source.kind, source]));
  }

  async execute(input: { kind: SearchKind; sourceId: string; language: SearchLanguage }): Promise<"indexed" | "removed"> {
    const source = this.sources.get(input.kind);
    const item = source ? await source.get(input.sourceId, input.language) : null;
    if (!item) {
      await this.index.remove(input.kind, input.sourceId, input.language);
      return "removed";
    }
    await this.index.upsert(this.ids.newId(), {
      kind: input.kind,
      sourceId: item.sourceId,
      language: item.language,
      title: item.title,
      summary: item.summary,
      sectionId: item.sectionId,
      articleType: item.articleType,
      tagNames: item.tagNames,
      publishedAt: item.publishedAt,
      path: item.path,
      imageMediaId: item.imageMediaId,
      sourceUpdatedAt: item.updatedAt,
      normalizerVersion: NORMALIZER_VERSION,
      normalized: {
        title: normalizeForSearch(item.title),
        tags: normalizeForSearch(item.tagNames.join(" ")),
        summary: normalizeForSearch(item.summary),
        body: normalizeForSearch(item.bodyText.slice(0, MAX_BODY_CHARACTERS)),
      },
    });
    return "indexed";
  }
}
