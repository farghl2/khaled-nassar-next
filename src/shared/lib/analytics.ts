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

/** A content page renders its parameters in this attribute (shared/lib/page-analytics); the tag reads them. */
export const PAGE_ANALYTICS_ATTRIBUTE = "data-page-analytics";

export function takePageAnalytics(): PageAnalytics {
  try {
    return JSON.parse(document.querySelector(`[${PAGE_ANALYTICS_ATTRIBUTE}]`)?.getAttribute(PAGE_ANALYTICS_ATTRIBUTE) ?? "{}") as PageAnalytics;
  } catch {
    return {};
  }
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

/**
 * Sends one reader event to GA. Does nothing when the tag isn't on the page (no Measurement ID, a staff
 * device, or before the tag loaded): `gtag` exists only after AnalyticsTag set it up.
 */
export function sendReaderEvent(event: ReaderEvent): void {
  if (typeof window === "undefined") return;
  const gtag = (window as Window & { gtag?: (...args: unknown[]) => void }).gtag;
  gtag?.("event", event.name, event.params);
}
