/** "2015 – 2020", or "2018 – Present" for a role still held, or one year when start and end match. */
export function yearRange(fromYear: number, toYear: number | null, present: string): string {
  if (toYear === null) return `${fromYear} – ${present}`;
  return fromYear === toYear ? String(fromYear) : `${fromYear} – ${toYear}`;
}
