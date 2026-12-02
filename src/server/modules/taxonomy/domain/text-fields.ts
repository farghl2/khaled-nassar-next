import { nameKey } from "@/server/platform/text/normalize-arabic";
import { fieldInvalid } from "./taxonomy-errors";

/** Trims and collapses inner spaces; checks the length (spec 04 §3.2). */
export function cleanName(field: string, value: string, min: number, max: number): string {
  const cleaned = value.trim().split(/\s+/).join(" ");
  if (cleaned.length < min || cleaned.length > max) throw fieldInvalid(field, "length", `Use ${min} to ${max} characters`);
  return cleaned;
}

/** Optional text: empty becomes null. */
export function cleanOptional(field: string, value: string | null | undefined, max: number): string | null {
  if (value === undefined || value === null) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.length > max) throw fieldInvalid(field, "too_long", `Use at most ${max} characters`);
  return trimmed;
}

export function nameKeys(nameAr: string, nameEn: string): { nameArKey: string; nameEnKey: string } {
  return { nameArKey: nameKey("ar", nameAr), nameEnKey: nameKey("en", nameEn) };
}

export type SlugChange = { from: string; to: string } | null;
