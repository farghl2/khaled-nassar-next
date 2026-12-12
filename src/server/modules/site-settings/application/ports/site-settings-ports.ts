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

export interface StaffNames {
  names(userIds: readonly string[]): Promise<Map<string, string>>;
}

/** Facts about this deployment, not settings: a preview or staging copy must never be indexed. */
export type SiteDeployment = {
  /** `VERCEL_ENV` is "production" (or not on Vercel) and `SITE_INDEXING` isn't "off". */
  indexable: boolean;
};

/** A section in the public menu (spec 04's ListPublicSections), with whether it has articles in the language. */
export type PublicMenuSection = { slug: string; nameAr: string; nameEn: string; hasArticles: boolean };

export interface PublicSections {
  list(language: "ar" | "en"): Promise<PublicMenuSection[]>;
}
