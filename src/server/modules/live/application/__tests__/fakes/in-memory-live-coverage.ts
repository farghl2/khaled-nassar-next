import type { Language } from "../../../domain/home-pin";
import { LiveCoverage, LiveUpdate } from "../../../domain/live-coverage";
import type { LiveCoverageRepository, LiveListFilter, LiveUpdateCursor } from "../../../domain/live-coverage-repository";
import type { LiveImageSummary, LiveIndexNow, LiveMedia, LiveMediaCheck, LiveNotifications } from "../../ports/live-ports";

const copyCoverage = (coverage: LiveCoverage) => new LiveCoverage({ ...coverage.props });
const copyUpdate = (update: LiveUpdate) => new LiveUpdate({ ...update.props });

/** Newest first: `postedAt`, then id, both descending (the database index). */
const newestFirst = (a: LiveUpdate, b: LiveUpdate) => b.props.postedAt.getTime() - a.props.postedAt.getTime() || b.id.localeCompare(a.id);

const isOlder = (update: LiveUpdate, cursor: LiveUpdateCursor) =>
  update.props.postedAt.getTime() < cursor.postedAt.getTime() || (update.props.postedAt.getTime() === cursor.postedAt.getTime() && update.id < cursor.id);

export class InMemoryLiveCoverageRepository implements LiveCoverageRepository {
  coverages = new Map<string, LiveCoverage>();
  updates = new Map<string, LiveUpdate>();

  async save(coverage: LiveCoverage) {
    this.coverages.set(coverage.id, copyCoverage(coverage));
  }
  async findById(id: string) {
    const found = this.coverages.get(id);
    return found ? copyCoverage(found) : null;
  }
  async findBySlug(slug: string) {
    const found = [...this.coverages.values()].find((row) => row.props.slug === slug);
    return found ? copyCoverage(found) : null;
  }
  async slugExists(slug: string) {
    return [...this.coverages.values()].some((row) => row.props.slug === slug);
  }
  async list(filter: LiveListFilter) {
    const all = [...this.coverages.values()]
      .filter((row) => (!filter.status || row.props.status === filter.status) && (!filter.language || row.props.language === filter.language))
      .sort((a, b) => b.props.startedAt.getTime() - a.props.startedAt.getTime());
    const page = all.slice((filter.page - 1) * filter.pageSize, filter.page * filter.pageSize);
    return { items: page.map((coverage) => ({ coverage: copyCoverage(coverage), updates: [...this.updates.values()].filter((u) => u.props.coverageId === coverage.id).length })), total: all.length };
  }
  async listForSitemap(language: Language) {
    return [...this.coverages.values()].filter((row) => row.props.language === language).map(copyCoverage);
  }
  async saveUpdate(update: LiveUpdate) {
    if ([...this.updates.values()].some((row) => row.props.clientId === update.props.clientId && row.id !== update.id)) throw new Error("live_update_client_id_key");
    this.updates.set(update.id, copyUpdate(update));
  }
  async findUpdate(coverageId: string, updateId: string) {
    const found = this.updates.get(updateId);
    return found && found.props.coverageId === coverageId ? copyUpdate(found) : null;
  }
  async findUpdateByClientId(clientId: string) {
    const found = [...this.updates.values()].find((row) => row.props.clientId === clientId);
    return found ? copyUpdate(found) : null;
  }
  async deleteUpdate(updateId: string) {
    this.updates.delete(updateId);
  }
  async listUpdates(coverageId: string, input: { before?: LiveUpdateCursor; limit: number; keyOnly?: boolean }) {
    const all = [...this.updates.values()]
      .filter((row) => row.props.coverageId === coverageId && (!input.keyOnly || row.props.isKey) && (!input.before || isOlder(row, input.before)))
      .sort(newestFirst);
    return { items: all.slice(0, input.limit).map(copyUpdate), hasOlder: all.length > input.limit };
  }
}

/** Ready images are the ids in `ready`, processing ones in `processing`, audio in `audio`; usage rows are kept per update. */
export class FakeLiveMedia implements LiveMedia {
  ready = new Set<string>(["m-photo"]);
  processing = new Set<string>(["m-processing"]);
  audio = new Set<string>(["m-audio"]);
  usage = new Map<string, readonly string[]>();

  async checkImage(mediaId: string): Promise<LiveMediaCheck> {
    if (this.ready.has(mediaId)) return { ok: true };
    if (this.processing.has(mediaId)) return { ok: false, reason: "not_ready" };
    return { ok: false, reason: this.audio.has(mediaId) ? "wrong_kind" : "not_found" };
  }
  async recordImage(updateId: string, mediaIds: readonly string[]) {
    if (mediaIds.length) this.usage.set(updateId, mediaIds);
    else this.usage.delete(updateId);
  }
  async summaries(mediaIds: readonly string[]) {
    const result = new Map<string, LiveImageSummary>();
    for (const id of mediaIds) if (this.ready.has(id)) result.set(id, { id, url: `https://media.test/${id}.jpg`, width: 1200, height: 800, altAr: "صورة", altEn: "Photo", credit: "KUNA", dominantColor: null });
    return result;
  }
}

export class RecordingLiveNotifications implements LiveNotifications {
  keyUpdates: { id: string; coverageId: string; language: Language }[] = [];

  async keyLiveUpdatePosted(update: { id: string; coverageId: string; language: Language }) {
    this.keyUpdates.push(update);
  }
}

export class RecordingIndexNow implements LiveIndexNow {
  urls: string[] = [];

  async submit(urls: readonly string[]) {
    this.urls.push(...urls);
  }
}
