import { fieldInvalid } from "./story-file-errors";

export type Language = "ar" | "en";
export const LANGUAGES: readonly Language[] = ["ar", "en"];

/**
 * Optional text (spec 05 §3.1): trimmed, inner spaces collapsed, empty → null, length checked.
 * `undefined` stays `undefined` so a patch can tell "not sent" from "cleared".
 */
export function cleanText(field: string, value: string | null | undefined, max: number, min = 1): string | null {
  if (value === undefined || value === null) return null;
  const cleaned = value.trim().split(/\s+/).join(" ");
  if (!cleaned) return null;
  if (cleaned.length < min || cleaned.length > max) {
    throw fieldInvalid(field, "length", min > 1 ? `Use ${min} to ${max} characters` : `Use at most ${max} characters`);
  }
  return cleaned;
}

/** Story file and event days are Kuwait days (UTC+3, no daylight saving). */
const KUWAIT_OFFSET_MS = 3 * 60 * 60 * 1000;

/** The Kuwait calendar day of an instant, as YYYY-MM-DD. */
export function kuwaitDay(instant: Date): string {
  return new Date(instant.getTime() + KUWAIT_OFFSET_MS).toISOString().slice(0, 10);
}

/** Adds whole days to a YYYY-MM-DD day. */
export function addDays(day: string, days: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function isDay(value: string): boolean {
  if (!DAY_PATTERN.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

/** An optional https link; anything else is a field error. */
export function cleanHttpsUrl(field: string, value: string | null | undefined): string | null {
  if (value === undefined || value === null || !value.trim()) return null;
  const trimmed = value.trim();
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    throw fieldInvalid(field, "invalid", "Use a full https link");
  }
  if (url.protocol !== "https:" || trimmed.length > 500) throw fieldInvalid(field, "invalid", "Use a full https link");
  return trimmed;
}
