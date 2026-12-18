/** Pure rules of the public live feed (spec 06 §2.8, §8.3), kept apart so they are unit tested. */

export type LiveImage = { id: string; url: string; width: number; height: number; alt: string | null; credit: string | null; dominantColor: string | null };
export type LiveFeedUpdate = { id: string; text: string; image: LiveImage | null; isKey: boolean; postedAt: string; editedAt: string | null };
export type LiveFeedSnapshot = { status: "live" | "ended"; version: string; pinnedSummary: string; summaryUpdatedAt: string; updates: LiveFeedUpdate[]; hasOlder: boolean };

/** Polled every 20 seconds while the page is visible and online (§2.8). */
export const POLL_MS = 20_000;

export type FeedMerge = { shown: LiveFeedUpdate[]; pending: LiveFeedUpdate[] };

/**
 * A fresh snapshot against what the reader sees: edits and deletions apply in place (no jump); updates the
 * reader hasn't seen wait behind "{n} new updates" so the page never moves under them. Older updates loaded
 * with "See more" stay unless the fresh list says they were deleted (it covers only the latest 50).
 */
export function mergeSnapshot(shown: readonly LiveFeedUpdate[], pending: readonly LiveFeedUpdate[], fresh: readonly LiveFeedUpdate[], freshHasOlder: boolean): FeedMerge {
  const freshById = new Map(fresh.map((update) => [update.id, update]));
  const oldestFresh = fresh.at(-1)?.postedAt ?? null;
  const known = new Set([...shown, ...pending].map((update) => update.id));
  const covered = (update: LiveFeedUpdate) => !freshHasOlder || (oldestFresh !== null && update.postedAt >= oldestFresh);
  const keep = (update: LiveFeedUpdate) => freshById.get(update.id) ?? (covered(update) ? null : update);
  return {
    shown: shown.map(keep).filter((update): update is LiveFeedUpdate => update !== null),
    pending: [...fresh.filter((update) => !known.has(update.id)), ...pending.map(keep).filter((update): update is LiveFeedUpdate => update !== null)],
  };
}

/** "Key updates only": `?key=1`. */
export const keyOnlyFrom = (search: string) => new URLSearchParams(search).get("key") === "1";

/** "11:42" in Kuwait time, Latin digits (Rule 10). */
export function liveClock(iso: string, language: "ar" | "en"): string {
  return new Intl.DateTimeFormat(language === "ar" ? "ar-KW-u-nu-latn" : "en-GB", { timeZone: "Asia/Kuwait", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
}

/** Read the API answer by hand: the reader ships no schema library. */
export function asSnapshot(body: unknown): LiveFeedSnapshot | null {
  const data = body && typeof body === "object" ? (body as { data?: unknown }).data : null;
  if (!data || typeof data !== "object") return null;
  const value = data as Partial<LiveFeedSnapshot>;
  if ((value.status !== "live" && value.status !== "ended") || typeof value.version !== "string" || !Array.isArray(value.updates)) return null;
  return value as LiveFeedSnapshot;
}

export type PollResult = { kind: "unchanged" } | { kind: "changed"; snapshot: LiveFeedSnapshot; etag: string | null } | { kind: "failed" };

/** One poll: `If-None-Match` with the last ETag; 304 means nothing changed. */
export async function pollLive(slug: string, language: "ar" | "en", etag: string | null, fetcher: typeof fetch = fetch): Promise<PollResult> {
  try {
    const response = await fetcher(`/api/public/live/${encodeURIComponent(slug)}?language=${language}`, { headers: etag ? { "If-None-Match": etag } : {} });
    if (response.status === 304) return { kind: "unchanged" };
    if (!response.ok) return { kind: "failed" };
    const snapshot = asSnapshot(await response.json());
    return snapshot ? { kind: "changed", snapshot, etag: response.headers.get("ETag") } : { kind: "failed" };
  } catch {
    return { kind: "failed" };
  }
}

/** "See more": the 50 updates before the oldest shown one. */
export async function fetchOlder(slug: string, language: "ar" | "en", before: string, fetcher: typeof fetch = fetch): Promise<{ updates: LiveFeedUpdate[]; hasOlder: boolean } | null> {
  try {
    const response = await fetcher(`/api/public/live/${encodeURIComponent(slug)}/updates?language=${language}&before=${encodeURIComponent(before)}`);
    if (!response.ok) return null;
    const data = ((await response.json()) as { data?: { updates?: unknown; hasOlder?: unknown } }).data;
    return data && Array.isArray(data.updates) ? { updates: data.updates as LiveFeedUpdate[], hasOlder: data.hasOlder === true } : null;
  } catch {
    return null;
  }
}
