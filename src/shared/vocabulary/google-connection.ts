/**
 * The Google connection (A-SET-02, F-J15, spec 08 §2.14): id formats, the test's result codes and the
 * GA4 custom dimensions every page view carries (T-GA-01).
 */

/** GA4 Measurement ID for the site tag: `G-` and 6 to 12 letters or digits. */
export const MEASUREMENT_ID = /^G-[A-Z0-9]{6,12}$/;
/** GA4 Property ID for the Data and Admin APIs: digits only. */
export const PROPERTY_ID = /^[0-9]{5,15}$/;
/** Search Console property: a domain property or a URL prefix ending with `/`. */
export const SEARCH_CONSOLE_SITE = /^(sc-domain:[a-z0-9.-]+\.[a-z]{2,}|https?:\/\/[^\s/]+(\/[^\s]*)?\/)$/;

/** The service account key file is a small JSON file; anything bigger isn't one. */
export const GOOGLE_KEY_MAX_LENGTH = 10_000;

/** What one Google API answered in "Test connection" (spec 08 §4). */
export const GOOGLE_RESULT_CODES = ["ok", "no_access", "not_found", "api_disabled", "key_invalid", "unavailable"] as const;
export type GoogleResultCode = (typeof GOOGLE_RESULT_CODES)[number];

/** Search Console permission levels that may submit sitemaps ("Submit again" needs Full). */
export const FULL_SEARCH_CONSOLE_LEVELS = ["siteOwner", "siteFullUser"] as const;

/**
 * The parameters registered as custom dimensions in GA4 (scope: Event): the page-view parameters of T-GA-01,
 * then the reader-event parameters the dashboard reads (T-GA-02, spec 11 §2.8). The journalist creates them
 * once in GA4; "Test connection" lists the missing ones.
 */
export const GA_CUSTOM_DIMENSIONS = [
  "content_id",
  "content_type",
  "section",
  "story_file",
  "site_language",
  "publish_date",
  "has_translation",
  "percent",
  "channel",
  "placement",
  "brief_date",
  "item_position",
  "from",
  "to",
] as const;
export type GaCustomDimension = (typeof GA_CUSTOM_DIMENSIONS)[number];

/** Overall state on the settings screen and in the site status (spec 11 reads it on every analytics screen). */
export const GOOGLE_CONNECTION_STATES = ["not_connected", "untested", "connected", "failing"] as const;
export type GoogleConnectionState = (typeof GOOGLE_CONNECTION_STATES)[number];
