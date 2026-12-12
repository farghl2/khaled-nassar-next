import type { AboutSettings } from "@/shared/contracts/site-settings.contract";
import { ABOUT_LIMITS } from "@/shared/vocabulary/about-page";

export { isBioLink } from "@/shared/contracts/site-settings.contract";

type Experience = AboutSettings["experience"][number];
type Award = AboutSettings["awards"][number];

/**
 * A speciality typed in the chip input: trimmed, cut to the limit, ignored when empty, already there
 * (case and spacing ignored) or when the list is full.
 */
export function addSpeciality(list: readonly string[], typed: string): string[] {
  const text = typed.trim().replace(/\s+/g, " ").slice(0, ABOUT_LIMITS.speciality);
  if (text === "" || list.length >= ABOUT_LIMITS.specialities) return [...list];
  if (list.some((item) => item.toLowerCase() === text.toLowerCase())) return [...list];
  return [...list, text];
}

/** A new experience row: this year, still held. */
export const newExperience = (thisYear: number): Experience => ({ role: { ar: "", en: "" }, organisation: { ar: "", en: "" }, fromYear: thisYear, toYear: null });
export const newAward = (thisYear: number): Award => ({ name: { ar: "", en: "" }, year: thisYear });

/** The focus point (0 to 1) for a tap at (x, y) on a box, rounded to two decimals. */
export function focusFromPoint(box: { left: number; top: number; width: number; height: number }, x: number, y: number): { x: number; y: number } {
  const clamp = (value: number) => Math.min(1, Math.max(0, Math.round(value * 100) / 100));
  return { x: clamp((x - box.left) / box.width), y: clamp((y - box.top) / box.height) };
}

/** Moves the focus point with the arrow keys, 5% a step. x counts from the photo's left edge in both languages. */
export function nudgeFocus(focus: { x: number; y: number }, key: string): { x: number; y: number } | null {
  const step = 0.05;
  const clamp = (value: number) => Math.min(1, Math.max(0, Math.round(value * 100) / 100));
  const horizontal = { ArrowLeft: -step, ArrowRight: step }[key];
  if (horizontal !== undefined) return { ...focus, x: clamp(focus.x + horizontal) };
  const vertical = { ArrowUp: -step, ArrowDown: step }[key];
  if (vertical !== undefined) return { ...focus, y: clamp(focus.y + vertical) };
  return null;
}

/** "50% 30%": the CSS object-position for a focus point. */
export const objectPosition = (focus: { x: number; y: number }) => `${Math.round(focus.x * 100)}% ${Math.round(focus.y * 100)}%`;

/** Adds an article to a language's selected list once, up to the limit. */
export function addSelected(list: readonly string[], id: string): string[] {
  if (list.includes(id) || list.length >= ABOUT_LIMITS.selectedArticles) return [...list];
  return [...list, id];
}

/** Languages where the bio is empty, for the flag on the form and the hub (F-J30). */
export { bioMissingIn } from "@/shared/vocabulary/about-page";
