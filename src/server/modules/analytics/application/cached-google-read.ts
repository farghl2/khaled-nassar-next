import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { ReportCache } from "./ports/analytics-ports";
import type { GoogleAccess, GoogleIds, GoogleResult, ReportSource } from "./ports/report-ports";
import { reportCacheKey } from "../domain/report-request";

const FETCH_TIMEOUT_MS = 20_000;
const MINUTE = 60_000;

/** How long an answer stays fresh (spec 11 §2.2): live minutes, today a quarter hour, finished days six hours. */
export const CACHE_TTL = { realtime: MINUTE, today: 15 * MINUTE, past: 6 * 60 * MINUTE, day: 24 * 60 * MINUTE } as const;

type Kind = Extract<ReportSource["kind"], "ga4" | "ga4_realtime" | "search_console">;

function timeout<T>(work: Promise<GoogleResult<T>>): Promise<GoogleResult<T>> {
  return Promise.race([work, new Promise<GoogleResult<T>>((resolve) => setTimeout(() => resolve({ ok: false, code: "unavailable" }), FETCH_TIMEOUT_MS))]);
}

/**
 * Every Google read goes through here (T-GA-03): a fresh cached answer is used as is; otherwise Google is
 * asked (20 s at most) and the answer kept; when Google fails the last answer is shown as "stale", and
 * with nothing kept the report says "failing". No key means "not connected".
 */
export class CachedGoogleRead {
  constructor(
    private readonly access: GoogleAccess,
    private readonly cache: ReportCache,
    private readonly clock: ClockPort,
  ) {}

  async read<T>(input: { report: string; kind: Kind; parts: unknown; ttlMs: number; customDimensions?: readonly string[] }, fetch: (ids: GoogleIds) => Promise<GoogleResult<T>>): Promise<{ data: T | null; source: ReportSource }> {
    const ids = await this.access.credentials();
    if (!ids || ids.propertyId === "") return { data: null, source: { kind: input.kind, status: "not_connected", asOf: null } };
    const key = reportCacheKey(input.report, input.parts, input.kind === "search_console" ? ids.searchConsoleSite : ids.propertyId);
    const kept = await this.cache.get(key);
    const now = this.clock.now();
    if (kept && now.getTime() - kept.fetchedAt.getTime() < input.ttlMs) return { data: kept.payload as T, source: { kind: input.kind, status: "ok", asOf: kept.fetchedAt.toISOString() } };
    const answer = await timeout(fetch(ids)).catch((): GoogleResult<T> => ({ ok: false, code: "unavailable" }));
    if (answer.ok) {
      await this.cache.put(key, input.report, answer.value, now);
      await this.access.recordSync(now);
      return { data: answer.value, source: { kind: input.kind, status: "ok", asOf: now.toISOString() } };
    }
    if (kept) return { data: kept.payload as T, source: { kind: input.kind, status: "stale", asOf: kept.fetchedAt.toISOString() } };
    // GA4 answers 400 for a custom dimension that isn't created yet (spec 11 §2.8).
    if (answer.code === "not_found" && input.customDimensions && input.customDimensions.length > 0)
      return { data: null, source: { kind: input.kind, status: "waiting_for_dimension", asOf: null, missingDimensions: [...input.customDimensions] } };
    return { data: null, source: { kind: input.kind, status: "failing", asOf: null } };
  }
}
