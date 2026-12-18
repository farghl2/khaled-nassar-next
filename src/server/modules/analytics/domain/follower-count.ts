import { FOLLOWER_PLATFORMS, type FollowerPlatform } from "@/shared/vocabulary/analytics";
import { InvalidFollowerEntryError } from "./analytics-errors";
import { daysBefore } from "./kuwait-day";

export type FollowerEntry = { recordedOn: string; counts: Partial<Record<FollowerPlatform, number | null>> };

export const MAX_FOLLOWERS = 100_000_000;
const EARLIEST_DAY = "2020-01-01";
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const REMINDER_AFTER_DAYS = 7;

export function checkFollowerCount(followers: number, field = "followers"): void {
  if (!Number.isInteger(followers) || followers < 0 || followers > MAX_FOLLOWERS) throw new InvalidFollowerEntryError({ [field]: [`A whole number from 0 to ${MAX_FOLLOWERS}`] });
}

/**
 * A day's counts (A-STATS-12): a real day between 2020 and today, at least one platform, each a whole
 * number from 0 to 100,000,000. Empty platforms are left out: a gap, never a zero.
 */
export function readFollowerEntry(entry: FollowerEntry, today: string): { recordedOn: string; counts: [FollowerPlatform, number][] } {
  const fieldErrors: Record<string, string[]> = {};
  // "2026-13-01" matches the pattern but is no date: Date.parse gives NaN, so check before formatting.
  const instant = DAY.test(entry.recordedOn) ? Date.parse(`${entry.recordedOn}T00:00:00Z`) : Number.NaN;
  const validDay = !Number.isNaN(instant) && new Date(instant).toISOString().slice(0, 10) === entry.recordedOn;
  if (!validDay) fieldErrors.recordedOn = ["A day as YYYY-MM-DD"];
  else if (entry.recordedOn > today) fieldErrors.recordedOn = ["Not in the future"];
  else if (entry.recordedOn < EARLIEST_DAY) fieldErrors.recordedOn = ["Not before 2020"];
  const counts: [FollowerPlatform, number][] = [];
  for (const platform of FOLLOWER_PLATFORMS) {
    const value = entry.counts[platform];
    if (value === null || value === undefined) continue;
    if (!Number.isInteger(value) || value < 0 || value > MAX_FOLLOWERS) fieldErrors[platform] = [`A whole number from 0 to ${MAX_FOLLOWERS}`];
    else counts.push([platform, value]);
  }
  if (counts.length === 0 && !Object.keys(fieldErrors).some((key) => key !== "recordedOn")) fieldErrors.counts = ["Type at least one count"];
  if (Object.keys(fieldErrors).length > 0) throw new InvalidFollowerEntryError(fieldErrors);
  return { recordedOn: entry.recordedOn, counts };
}

/** The reminder shows when nothing was typed yet or the newest count is more than 7 days old. */
export function followerReminderDue(newestDay: string | null, today: string): boolean {
  return newestDay === null || newestDay < daysBefore(today, REMINDER_AFTER_DAYS);
}
