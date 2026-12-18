/** Kuwait is UTC+3 all year (no daylight saving): the calendar day there, as yyyy-mm-dd. */
export function kuwaitDay(instant: Date): string {
  return new Date(instant.getTime() + 3 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

/** The year in Kuwait. */
export function kuwaitYear(instant: Date): number {
  return Number(kuwaitDay(instant).slice(0, 4));
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** A real calendar day written as yyyy-mm-dd (2026-02-30 is not one). */
export function isCalendarDay(value: string): boolean {
  if (!DAY.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
