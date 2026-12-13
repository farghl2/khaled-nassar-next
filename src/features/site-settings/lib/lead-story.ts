import type { LeadStoryPinDto } from "@/shared/contracts/lead-story.contract";

/** Choices and wording rules of the lead-story page (spec 06 §8.2). */

export const PIN_DURATIONS = ["6h", "12h", "24h", "3d", "untilRemoved"] as const;
export type PinDuration = (typeof PIN_DURATIONS)[number];

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;
const DURATION_HOURS: Record<Exclude<PinDuration, "untilRemoved">, number> = { "6h": 6, "12h": 12, "24h": 24, "3d": 72 };

/** The `pinnedUntil` to send for a chip: null for "until I remove it". */
export function pinnedUntilFor(duration: PinDuration, now: Date): string | null {
  if (duration === "untilRemoved") return null;
  return new Date(now.getTime() + DURATION_HOURS[duration] * HOUR_MS).toISOString();
}

/** What a language's card says about its pin. Ended pins read as "nothing pinned": the home page shows the newest. */
export type PinState = "none" | "active" | "ended" | "unpublished";

export function pinStateOf(pin: LeadStoryPinDto | null, now: number | null): PinState {
  if (!pin) return "none";
  const ended = now === null ? !pin.inEffect && pin.article !== null : pin.pinnedUntil !== null && Date.parse(pin.pinnedUntil) <= now;
  if (ended) return "ended";
  return pin.article ? "active" : "unpublished";
}

/**
 * "Ends in 5 hours": days from 48 hours, hours from 1 hour, minutes below (rounded up). Days and hours are
 * rounded to the nearest, so a new 6 h pin says 6 even when the page's clock is a minute old.
 */
export function timeLeft(pinnedUntil: string, now: number): { unit: "days" | "hours" | "minutes"; count: number } {
  const ms = Math.max(0, Date.parse(pinnedUntil) - now);
  const hours = Math.round(ms / HOUR_MS);
  if (hours >= 48) return { unit: "days", count: Math.round(hours / 24) };
  if (ms >= HOUR_MS) return { unit: "hours", count: hours };
  return { unit: "minutes", count: Math.max(1, Math.ceil(ms / MINUTE_MS)) };
}
