/** Pure rules of the public breaking banner (spec 06 §2.7, §8.3), kept apart so they are unit tested. */

export type PublicBreaking = { id: string; headline: string; href: string; publishedAt: string; endsAt: string };

export const DISMISSED_KEY = "kn:breaking-dismissed";
const KEEP_DISMISSED = 20;

/** The dismissed banner ids, newest last; anything unreadable counts as none. */
export function readDismissed(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}

/** Adds an id, keeping only the last 20 so the list never grows. */
export function addDismissed(ids: readonly string[], id: string): string[] {
  return [...ids.filter((known) => known !== id), id].slice(-KEEP_DISMISSED);
}

/** Read the API answer by hand: the banner ships no schema library to readers. */
export function asPublicBreaking(body: unknown): PublicBreaking | null {
  if (!body || typeof body !== "object") return null;
  const data = (body as { data?: unknown }).data;
  if (!data || typeof data !== "object") return null;
  const { id, headline, href, publishedAt, endsAt } = data as Record<string, unknown>;
  if (typeof id !== "string" || typeof headline !== "string" || typeof href !== "string" || typeof publishedAt !== "string" || typeof endsAt !== "string") return null;
  // Only a path on this site: the banner never links away.
  if (!href.startsWith("/") || href.startsWith("//")) return null;
  return { id, headline, href, publishedAt, endsAt };
}

function samePath(a: string, b: string): boolean {
  const clean = (path: string) => {
    let decoded = path;
    try {
      decoded = decodeURIComponent(path);
    } catch {
      // keep it as it is
    }
    return decoded.replace(/\/+$/, "");
  };
  return clean(a) === clean(b);
}

/**
 * Whether the bar shows (§2.7): not after the reader dismissed it, not after it ended, not on the page it
 * points to, and not on the home page when the owner hid the home page's breaking block.
 */
export function shouldShow(input: { alert: PublicBreaking | null; dismissed: readonly string[]; pathname: string; language: string; showOnHome: boolean; now: number }): boolean {
  const { alert, dismissed, pathname, language, showOnHome, now } = input;
  if (!alert) return false;
  if (dismissed.includes(alert.id)) return false;
  if (Date.parse(alert.endsAt) <= now) return false;
  if (samePath(pathname, alert.href)) return false;
  if (!showOnHome && samePath(pathname, `/${language}`)) return false;
  return true;
}

/** "5 min ago" from minutes, hours from 60 minutes on. */
export function agoParts(publishedAt: string, now: number): { unit: "minutes" | "hours"; count: number } {
  const minutes = Math.max(1, Math.floor((now - Date.parse(publishedAt)) / 60_000));
  return minutes < 60 ? { unit: "minutes", count: minutes } : { unit: "hours", count: Math.floor(minutes / 60) };
}
