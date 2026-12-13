/** Kuwait is UTC+3 all year: its midnight is 21:00 UTC. */
const KUWAIT_OFFSET_MS = 3 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
/** Spec 06 §7: a brief page is never cached for less than this. */
const MIN_SECONDS = 30;
/** Below 5 minutes Next.js stops treating a cache as part of the page (a "dynamic hole"), so it never expires sooner. */
const MIN_EXPIRE_SECONDS = 300;

/**
 * How long a brief page, the archive or the home block may stay cached (spec 06 §7, ADR 016): until the next
 * scheduled brief in the language goes out, or Kuwait midnight (when "today" moves on), whichever comes
 * first. Never less than 30 seconds.
 */
export function briefCacheSeconds(nextChangeAt: string | null, now: Date): number {
  const nextMidnight = (Math.floor((now.getTime() + KUWAIT_OFFSET_MS) / DAY_MS) + 1) * DAY_MS - KUWAIT_OFFSET_MS;
  const nextChange = nextChangeAt ? Date.parse(nextChangeAt) : Number.POSITIVE_INFINITY;
  const seconds = Math.ceil((Math.min(nextMidnight, nextChange) - now.getTime()) / 1000);
  return Math.max(MIN_SECONDS, seconds);
}

/**
 * The cache profile for a lifetime in seconds: after `revalidate` the next visit refreshes it; `expire`
 * is kept at 5 minutes or more so the brief stays part of the cached page (see MIN_EXPIRE_SECONDS).
 */
export function briefCacheProfile(seconds: number): { stale: number; revalidate: number; expire: number } {
  return { stale: Math.min(seconds, MIN_EXPIRE_SECONDS), revalidate: seconds, expire: Math.max(seconds * 2, MIN_EXPIRE_SECONDS) };
}
