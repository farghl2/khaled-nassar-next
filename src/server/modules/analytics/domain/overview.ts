import type { SourceGroup } from "@/shared/vocabulary/analytics";

/** A number with its comparison (spec 11 §3.4): `change` is null when there is nothing to compare with, "new" when the previous was 0. */
export type Kpi = { value: number; previous: number | null; change: number | "new" | null; trend: number[] };

export function changeOf(current: number, previous: number | null): number | "new" | null {
  if (previous === null) return null;
  if (previous === 0) return current === 0 ? 0 : "new";
  return (current - previous) / previous;
}

export function kpi(value: number, previous: number | null, trend: number[] = []): Kpi {
  return { value, previous, change: changeOf(value, previous), trend };
}

/** Weekly returning readers (★, the main success measure): returning users per ISO week, averaged. */
export function weeklyAverage(perWeek: readonly number[]): number {
  if (perWeek.length === 0) return 0;
  return Math.round(perWeek.reduce((sum, value) => sum + value, 0) / perWeek.length);
}

/** The summary line's facts; the words are templates in the locales (A-STATS-01, no AI). */
export type SummaryLine = { kind: "flat" } | { kind: "up" | "down"; metric: "views" | "users"; change: number; topGroup: SourceGroup | null };

const FLAT = 0.02;

/**
 * The metric that moved most (views or users) and the source group that gained most users.
 * Below 2% either way is "about the same". Nothing to compare with → no line.
 */
export function summaryLineOf(input: { views: Kpi; users: Kpi; groupGains: readonly { group: SourceGroup; gain: number }[] }): SummaryLine | null {
  const candidates = (["views", "users"] as const).flatMap((metric) => {
    const change = input[metric].change;
    return typeof change === "number" ? [{ metric, change }] : [];
  });
  if (candidates.length === 0) return null;
  const biggest = candidates.reduce((best, next) => (Math.abs(next.change) > Math.abs(best.change) ? next : best));
  if (Math.abs(biggest.change) < FLAT) return { kind: "flat" };
  const up = biggest.change > 0;
  const top = [...input.groupGains].filter((entry) => (up ? entry.gain > 0 : entry.gain < 0)).sort((a, b) => (up ? b.gain - a.gain : a.gain - b.gain))[0];
  return { kind: up ? "up" : "down", metric: biggest.metric, change: biggest.change, topGroup: top?.group ?? null };
}
