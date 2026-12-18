import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { SearchIndex } from "../domain/search-index";
import type { SearchKind, SearchLanguage } from "../domain/search-document";
import type { IndexSearchDocument } from "./index-search-document.use-case";
import type { SearchableContentSource } from "./ports/searchable-content-source";

const LANGUAGES: readonly SearchLanguage[] = ["ar", "en"];
/** At most 200 changed items per source per run (spec 09 §7); the rest go next minute. */
export const SYNC_BATCH = 200;

export type SyncCounts = Partial<Record<SearchKind, { indexed: number; removed: number; failed: number }>>;

/**
 * The search sync (spec 09 §2.12 B, §7 `sync-search-index`): every minute and nightly, asks each source what
 * changed since its watermark and re-indexes those items in both languages. The watermark moves only past
 * items done, so a failure is retried by the next run.
 */
export class SyncSearchIndex {
  constructor(
    private readonly sources: readonly SearchableContentSource[],
    private readonly index: SearchIndex,
    private readonly indexer: IndexSearchDocument,
    private readonly clock: ClockPort,
  ) {}

  async execute(): Promise<SyncCounts> {
    const counts: SyncCounts = {};
    for (const source of this.sources) counts[source.kind] = await this.syncSource(source);
    return counts;
  }

  private async syncSource(source: SearchableContentSource) {
    const counts = { indexed: 0, removed: 0, failed: 0 };
    const since = (await this.index.watermark(source.kind)) ?? new Date(0);
    const changes = await source.changedSince(since, SYNC_BATCH);
    const done: Date[] = [];
    let failedAt: Date | null = null;
    for (const change of changes) {
      try {
        for (const language of LANGUAGES) {
          const result = await this.indexer.execute({ kind: source.kind, sourceId: change.sourceId, language });
          counts[result] += 1;
        }
        done.push(change.changedAt);
      } catch (error) {
        console.error(`Search sync failed for ${source.kind} ${change.sourceId}`, error);
        counts.failed += 1;
        failedAt = change.changedAt;
        break;
      }
    }
    if (changes.length === 0) return counts;
    await this.index.saveWatermark(source.kind, nextWatermark(since, done, failedAt, changes.length === SYNC_BATCH ? changes[changes.length - 1]!.changedAt : null), this.clock.now());
    return counts;
  }
}

/**
 * How far the next run can start (it reads changes strictly after the watermark). Items that changed at
 * the same instant as a failure, or as the last item of a full batch, are read again next run, so none is
 * skipped; a full batch that all changed at one instant steps past it.
 */
export function nextWatermark(since: Date, done: readonly Date[], failedAt: Date | null, fullBatchLast: Date | null): Date {
  const cut = failedAt ?? fullBatchLast;
  let watermark = since;
  for (const at of done) if ((!cut || at < cut) && at > watermark) watermark = at;
  if (!failedAt && cut && watermark.getTime() === since.getTime()) return cut;
  return watermark;
}
