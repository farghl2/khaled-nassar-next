/** Kuwait is UTC+3 all year (no daylight saving): analytics days are Kuwait calendar days (spec 11 §3.1). */
const KUWAIT_OFFSET_MS = 3 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** The Kuwait calendar day of an instant, as YYYY-MM-DD. */
export function kuwaitDay(instant: Date): string {
  return new Date(instant.getTime() + KUWAIT_OFFSET_MS).toISOString().slice(0, 10);
}

/** The Kuwait day `days` before (negative: after) the given day. */
export function daysBefore(day: string, days: number): string {
  return new Date(new Date(`${day}T00:00:00Z`).getTime() - days * DAY_MS).toISOString().slice(0, 10);
}
