/**
 * Google Analytics on the public site (T-GA-01, R-UX-05, spec 08 §8.3). GA loads only with a Measurement
 * ID, never on a staff device (§2.16), after the content, with Consent Mode denied until the reader agrees.
 */
import type { ConsentChoice } from "./consent";

/** Set by the dashboard shell on load, removed at sign-out: staff reading the site aren't counted (§2.16). */
export const STAFF_FLAG_KEY = "kn_staff";

export function markStaffDevice(): void {
  try {
    window.localStorage.setItem(STAFF_FLAG_KEY, "1");
  } catch {
    // Storage blocked: this visit is counted, which is harmless.
  }
}

export function clearStaffDevice(): void {
  try {
    window.localStorage.removeItem(STAFF_FLAG_KEY);
  } catch {
    // Nothing to clear.
  }
}

export function isStaffDevice(): boolean {
  try {
    return window.localStorage.getItem(STAFF_FLAG_KEY) === "1";
  } catch {
    return false;
  }
}

/** GA loads only with an id and on a reader's device. */
export function shouldLoadAnalytics(measurementId: string | null, staffDevice: boolean): measurementId is string {
  return measurementId !== null && measurementId !== "" && !staffDevice;
}

/** Consent Mode v2 before the tag: everything denied until the reader says yes (R-UX-05). */
export const CONSENT_DEFAULT = { analytics_storage: "denied", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" } as const;

/** Only analytics storage is ever granted: the site has no ads (T-LEGAL-03). */
export function consentUpdate(choice: ConsentChoice): { analytics_storage: "granted" | "denied" } {
  return { analytics_storage: choice };
}

export function gtagScriptUrl(measurementId: string): string {
  return `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
}

/** The T-GA-01 page-view parameters a content page sets through the frame's analytics slot. */
export type PageAnalytics = Partial<Record<"content_id" | "content_type" | "section" | "story_file" | "publish_date" | "has_translation", string>>;

let currentPage: PageAnalytics = {};

/** Called by a content page (spec 03 onwards) before its page view is sent. */
export function setPageAnalytics(params: PageAnalytics): void {
  currentPage = { ...params };
}

export function takePageAnalytics(): PageAnalytics {
  const params = currentPage;
  currentPage = {};
  return params;
}

/** One page view: where, the page's language and its T-GA-01 parameters. */
export function pageViewEvent(input: { location: string; title: string; language: "ar" | "en"; page: PageAnalytics }) {
  return { page_location: input.location, page_title: input.title, site_language: input.language, ...input.page };
}

/**
 * The reader events of T-GA-02 the site sends (spec 06 §8.3, spec 11 §3.6): the one definition the site and
 * the dashboard share. Parameter names here are the GA4 custom dimensions of GA_CUSTOM_DIMENSIONS.
 */
export type ShareChannel = "whatsapp" | "x" | "copy" | "sheet";
export type ReaderEvent =
  | { name: "brief_item_click"; params: { brief_date: string; item_position: number } }
  | { name: "scroll_depth"; params: { percent: 25 | 50 | 75 | 100; content_id: string } }
  | { name: "share_click"; params: { channel: ShareChannel; content_id: string } }
  | { name: "whatsapp_join_click"; params: { placement: "brief" | "footer" | "article"; content_id?: string } }
  | { name: "language_switch"; params: { from: "ar" | "en"; to: "ar" | "en"; had_translation?: boolean } }
  | { name: "site_search"; params: { term: string; results_count: number } };

/** The GA4 `content_id` of an article (T-GA-01): `a_` and its id. */
export const articleContentId = (articleId: string) => `a_${articleId}`;

/** `publish_date` (T-GA-01): the Kuwait calendar day of an instant, YYYY-MM-DD (Kuwait is UTC+3 all year). */
export function kuwaitDateOf(instant: string): string {
  return new Date(Date.parse(instant) + 3 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

/** The scroll marks of `scroll_depth`. */
export const SCROLL_MARKS = [25, 50, 75, 100] as const;

/** The marks a reader has reached when `fraction` (0–1) of the article body is above the screen's bottom. */
export function reachedMarks(fraction: number): (typeof SCROLL_MARKS)[number][] {
  return SCROLL_MARKS.filter((mark) => fraction * 100 >= mark);
}

/** A term for `site_search`: trimmed, lower case, at most 60 characters. Never more than the reader typed. */
export function searchEventTerm(term: string): string {
  return term.trim().toLowerCase().replace(/\s+/g, " ").slice(0, 60);
}

/**
 * `language_switch` (T-GA-02): the GA tag remembers the language of the tab's last page and sends this when
 * the next page is in the other one, whichever link was used (header switch or a translation link).
 * `hasTranslation` comes from the page's `has_translation` parameter, when the page sets it.
 */
export function languageSwitchEvent(previous: string | null, language: "ar" | "en", hasTranslation?: string): ReaderEvent | null {
  if ((previous !== "ar" && previous !== "en") || previous === language) return null;
  const params: Extract<ReaderEvent, { name: "language_switch" }>["params"] = { from: previous, to: language };
  if (hasTranslation === "true" || hasTranslation === "false") params.had_translation = hasTranslation === "true";
  return { name: "language_switch", params };
}

/** Tabs count an article once per 30 minutes (T-DATA-01, spec 11 §2.3): reloads aren't new views. */
const VIEW_AGAIN_AFTER_MS = 30 * 60 * 1000;
const viewKey = (articleId: string, language: string) => `kn_view:${language}:${articleId}`;

/**
 * Sends the platform view counter's beacon (T-DATA-01): no cookie, no reader data, not from a staff device,
 * once per article per tab every 30 minutes. Returns whether it was sent.
 */
export function countArticleView(articleId: string, language: "ar" | "en", now = Date.now()): boolean {
  if (typeof window === "undefined" || isStaffDevice()) return false;
  try {
    const last = Number(window.sessionStorage.getItem(viewKey(articleId, language)));
    if (last && now - last < VIEW_AGAIN_AFTER_MS) return false;
    window.sessionStorage.setItem(viewKey(articleId, language), String(now));
  } catch {
    // Storage blocked: count this view anyway.
  }
  void fetch("/api/public/views", { method: "POST", keepalive: true, credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ articleId, language }) }).catch(() => undefined);
  return true;
}

/**
 * Reader events on server-rendered markup, without client code on the page (the public script budget):
 * `data-reader-event` on a link or button is sent when it's clicked; `data-reader-event-on-show` on any
 * element is sent with the page view. The GA tag does both, so nothing runs when GA isn't on the page.
 */
export const READER_EVENT_ATTRIBUTE = "data-reader-event";
export const READER_EVENT_ON_SHOW_ATTRIBUTE = "data-reader-event-on-show";
const READER_EVENT_NAMES: readonly ReaderEvent["name"][] = ["brief_item_click", "scroll_depth", "share_click", "whatsapp_join_click", "language_switch", "site_search"];

/** The attribute value for a reader event. */
export const readerEventAttribute = (event: ReaderEvent): string => JSON.stringify(event);

/** Reads an attribute value back; anything that isn't one of our events is ignored. */
export function parseReaderEvent(text: string | null | undefined): ReaderEvent | null {
  if (!text) return null;
  try {
    const value = JSON.parse(text) as { name?: unknown; params?: unknown };
    if (typeof value.name !== "string" || !READER_EVENT_NAMES.includes(value.name as ReaderEvent["name"])) return null;
    if (typeof value.params !== "object" || value.params === null) return null;
    return value as ReaderEvent;
  } catch {
    return null;
  }
}

/**
 * Sends one reader event to GA. Does nothing when the tag isn't on the page (no Measurement ID, a staff
 * device, or before the tag loaded): `gtag` exists only after AnalyticsTag set it up.
 */
export function sendReaderEvent(event: ReaderEvent): void {
  if (typeof window === "undefined") return;
  const gtag = (window as Window & { gtag?: (...args: unknown[]) => void }).gtag;
  gtag?.("event", event.name, event.params);
}
