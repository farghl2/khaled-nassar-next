/** Spec 06 §7: a time-aware public block is never cached for less than this. */
const MIN_SECONDS = 30;
/** With no pin ending, the lead story changes only when an article is published, which refreshes it by tag. */
const MAX_SECONDS = 60 * 60;

/**
 * How long the home page's lead story may stay cached (spec 06 §2.12, ADR 016): until the pin ends, so the
 * newest article takes over with no job run; at most an hour; never less than 30 seconds.
 */
export function leadStoryCacheSeconds(nextChangeAt: string | null, now: Date): number {
  if (!nextChangeAt) return MAX_SECONDS;
  const seconds = Math.ceil((Date.parse(nextChangeAt) - now.getTime()) / 1000);
  return Math.min(MAX_SECONDS, Math.max(MIN_SECONDS, seconds));
}
