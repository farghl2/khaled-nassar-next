import type { SearchIndex } from "../domain/search-index";
import { NORMALIZER_VERSION } from "../domain/normalize-for-search";
import type { SearchKind, SearchLanguage } from "../domain/search-document";
import type { IndexSearchDocument } from "./index-search-document.use-case";
import type { SearchableContentSource } from "./ports/searchable-content-source";

const LANGUAGES: readonly SearchLanguage[] = ["ar", "en"];
const PAGE = 500;

export type ReindexCounts = { indexed: number; removed: number; failed: number };

/**
 * `pnpm search:reindex` ("full": every public item) and the nightly `check-search-index` ("check": only
 * items missing from the index, changed since they were indexed, or made with an older normaliser; at most
 * `limit` per run). Both remove documents whose item is no longer public.
 */
export class ReindexSearch {
  constructor(
    private readonly sources: readonly SearchableContentSource[],
    private readonly index: SearchIndex,
    private readonly indexer: IndexSearchDocument,
  ) {}

  async execute(input: { mode: "full" | "check"; limit?: number; kind?: SearchKind }): Promise<ReindexCounts> {
    const counts: ReindexCounts = { indexed: 0, removed: 0, failed: 0 };
    let budget = input.limit ?? Number.POSITIVE_INFINITY;
    for (const source of this.sources) {
      if (input.kind && source.kind !== input.kind) continue;
      for (const language of LANGUAGES) {
        const indexed = new Map((await this.index.entries(source.kind, language)).map((entry) => [entry.sourceId, entry]));
        const live = new Set<string>();
        let after: string | null = null;
        for (;;) {
          const page = await source.listPublic(language, after, PAGE);
          for (const item of page) {
            live.add(item.sourceId);
            const entry = indexed.get(item.sourceId);
            const stale = !entry || entry.sourceUpdatedAt < item.updatedAt || entry.normalizerVersion < NORMALIZER_VERSION;
            if (budget <= 0 || (input.mode === "check" && !stale)) continue;
            budget -= 1;
            await this.run(counts, () => this.indexer.execute({ kind: source.kind, sourceId: item.sourceId, language }));
          }
          if (page.length < PAGE) break;
          after = page[page.length - 1]!.sourceId;
        }
        for (const sourceId of indexed.keys()) {
          if (live.has(sourceId)) continue;
          await this.run(counts, async () => {
            await this.index.remove(source.kind, sourceId, language);
            return "removed";
          });
        }
      }
    }
    return counts;
  }

  private async run(counts: ReindexCounts, work: () => Promise<"indexed" | "removed">): Promise<void> {
    try {
      counts[await work()] += 1;
    } catch (error) {
      console.error("Re-indexing an item failed", error);
      counts.failed += 1;
    }
  }
}
