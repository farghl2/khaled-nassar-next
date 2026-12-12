/**
 * What the site-settings use cases need from other modules and the deployment (spec 08 §4, Ports).
 * Modules never import each other's layers: the composition root builds these from their index.ts.
 */

export type MediaCheck = { ok: true; warnings: string[] } | { ok: false; reason: "not_found" | "not_ready" | "wrong_kind" };

/** A ready image as the settings screens preview it. */
export type MediaPreview = { url: string; width: number; height: number };

export interface SettingsMedia {
  /** Is this a ready image? Warnings for small sizes (logo under 400 px…). */
  checkImage(mediaId: string, role: string): Promise<MediaCheck>;
  /** Replaces the group's usage rows for one role (an empty list removes them). */
  recordUsage(ownerId: string, role: string, mediaIds: readonly string[]): Promise<void>;
  previews(mediaIds: readonly string[]): Promise<Map<string, MediaPreview>>;
}

/**
 * Do the sections and pages a value points to exist (spec 08 §4 step 4)? Sections come from spec 04's
 * taxonomy module; pages are spec 08's own (slice 7).
 */
export interface SettingsTargets {
  missingSections(sectionIds: readonly string[]): Promise<string[]>;
  missingPages(pageIds: readonly string[]): Promise<string[]>;
  /** Live articles among the ids (spec 03), with their titles and the languages they are published in. */
  articles(articleIds: readonly string[]): Promise<Map<string, ArticleLabel>>;
}

/** An article a setting points to, as the settings screens name it. */
export type ArticleLabel = { title: { ar: string | null; en: string | null }; publishedIn: ("ar" | "en")[] };

export interface StaffNames {
  names(userIds: readonly string[]): Promise<Map<string, string>>;
}

/** Facts about this deployment, not settings: a preview or staging copy must never be indexed. */
export type SiteDeployment = {
  /** `VERCEL_ENV` is "production" (or not on Vercel) and `SITE_INDEXING` isn't "off". */
  indexable: boolean;
};

/** A section in the public menu (spec 04's ListPublicSections), with whether it has articles in the language. */
export type PublicMenuSection = { id: string; slug: string; nameAr: string; nameEn: string; hasArticles: boolean };

export interface PublicSections {
  list(language: "ar" | "en"): Promise<PublicMenuSection[]>;
}

/** A pinned lead story (`home_pin`, spec 08 §2.0) with its title in the pin's language. */
export type LeadStoryPin = { language: "ar" | "en"; articleId: string; title: string | null; pinnedUntil: Date | null };

export interface LeadStoryPins {
  current(): Promise<LeadStoryPin[]>;
}

/** robots.txt groups from the AI crawler policy (spec 08 §3.7): `AiCrawlerPolicy`. */
export interface CrawlerPolicy {
  rules(): Promise<{ userAgent: string; allow: boolean }[]>;
}

/** Result of sending one sitemap or URL batch to a search engine. */
export type SubmissionCode = "ok" | "not_connected" | "no_permission" | "failed";

/** Google Search Console `sitemaps.submit` (spec 08 §7). The real client comes with the Google connection (slice 9). */
export interface SearchConsole {
  submitSitemap(sitemapUrl: string): Promise<SubmissionCode>;
}

/** IndexNow (T-AI-05): one call per batch of at most 10,000 URLs. */
export interface IndexNowSubmitter {
  submit(key: string, urls: readonly string[]): Promise<SubmissionCode>;
}

/** Article URLs first published in the last `hours` hours (spec 03), absolute. */
export interface RecentArticleUrls {
  list(hours: number): Promise<string[]>;
}

/** The person behind the site until the About settings exist (slice 6 replaces this). */
export type JournalistFacts = { name: { ar: string; en: string }; jobTitle: { ar: string; en: string }; shortBio: { ar: string; en: string }; specialities: { ar: string[]; en: string[] }; photoUrl: string | null };

export interface JournalistProfile {
  facts(): Promise<JournalistFacts>;
}

/** Page slugs and the shared redirects module (spec 04 §2.4): `/{lang}/{slug}` paths of kind "pages". */
export interface PageRedirects {
  /** The slug's paths redirect somewhere other than this page's own current slug. */
  isReserved(slug: string, currentSlug?: string): Promise<boolean>;
  /** Old slug → new slug in both languages, after a published page's slug changed. */
  add(oldSlug: string, newSlug: string, actorId: string): Promise<void>;
}

/** One entry of the corrections log (spec 03's `ListPublishedCorrections`, spec 08 §2.18). */
export type PublishedCorrection = { id: string; description: string; correctedAt: Date; articleTitle: string; articlePath: string };

export interface CorrectionsLog {
  list(input: { language: "ar" | "en"; page: number; pageSize: number }): Promise<{ items: PublishedCorrection[]; total: number }>;
}

/** A public image in use with its credit (the media module's `ListPublicImageCredits`, spec 08 §2.17). */
export type ImageCredit = { id: string; url: string; alt: string | null; credit: string | null; sourceUrl: string | null; license: string | null };

export interface ImageCredits {
  list(language: "ar" | "en"): Promise<ImageCredit[]>;
}

/** What a request made with a crawler's user agent got back; `null` status: timeout or network error. */
export type CrawlerProbeAnswer = { status: number | null; cloudflareMitigated: boolean };

/** Fetches a page as a crawler would (user agent only), with a 5 s timeout (spec 08 §2.13). */
export interface CrawlerProbe {
  fetchAs(userAgent: string, url: string): Promise<CrawlerProbeAnswer>;
}

/** The service account as the Google adapters sign with it (never leaves the server). */
export type GoogleCredentials = { clientEmail: string; privateKey: string; projectId: string };

export type GoogleApiCode = "ok" | "no_access" | "not_found" | "api_disabled" | "key_invalid" | "unavailable";

/**
 * The Google REST calls the site makes (spec 08 §4): each signs in with the service account and maps
 * Google's answer to a result code. The adapter uses node:crypto and fetch (no googleapis package).
 */
export interface GoogleApis {
  /** GA4 Data API: a one-day report on the property. */
  runReport(credentials: GoogleCredentials, propertyId: string): Promise<GoogleApiCode>;
  /** GA4 Admin API: the property's custom dimension parameter names. */
  listCustomDimensions(credentials: GoogleCredentials, propertyId: string): Promise<{ code: GoogleApiCode; parameterNames: string[] }>;
  /** Search Console `sites.get`: our permission level on the site. */
  getSearchConsoleSite(credentials: GoogleCredentials, site: string): Promise<{ code: GoogleApiCode; permissionLevel: string | null }>;
  /** Search Console `sitemaps.submit`. */
  submitSitemap(credentials: GoogleCredentials, site: string, sitemapUrl: string): Promise<GoogleApiCode>;
}

/** Facts about a private key that need node:crypto: its fingerprint, or null when it can't be loaded. */
export interface ServiceAccountKeys {
  fingerprint(privateKeyPem: string): string | null;
}
