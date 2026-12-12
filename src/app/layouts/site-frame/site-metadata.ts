import type { Metadata } from "next";
import { publicEnv } from "@/shared/config/env";

/** What the layout reads from the SEO settings (spec 08 §4 GetSeoDefaults). */
export type SiteSeoDefaults = {
  language: "ar" | "en";
  siteName: string;
  /** With `%s` where the page title goes. */
  titleTemplate: string;
  homeTitle: string;
  defaultDescription: string;
  shareImage: { url: string; width: number; height: number } | null;
  xHandle: string | null;
  verification: { google: string | null; bing: string | null };
  indexable: boolean;
};

const OG_LOCALE = { ar: "ar_KW", en: "en_US" } as const;

/**
 * Every public page's metadata defaults (spec 08 §8.3): the title template, the default description,
 * Open Graph and X defaults with the default share image, verification tags, and noindex when the site
 * is hidden or isn't production. Pages add their own title, description, canonical and hreflang.
 */
export function siteMetadata(seo: SiteSeoDefaults): Metadata {
  const images = seo.shareImage ? [seo.shareImage] : undefined;
  return {
    // Absolute URLs: search engines ignore relative hreflang and canonical links.
    metadataBase: new URL(publicEnv.NEXT_PUBLIC_SITE_URL),
    title: { default: seo.homeTitle, template: seo.titleTemplate },
    description: seo.defaultDescription,
    applicationName: seo.siteName,
    openGraph: { type: "website", siteName: seo.siteName, locale: OG_LOCALE[seo.language], ...(images ? { images } : {}) },
    twitter: { card: "summary_large_image", ...(seo.xHandle ? { site: seo.xHandle } : {}), ...(images ? { images: images.map((image) => image.url) } : {}) },
    verification: {
      ...(seo.verification.google ? { google: seo.verification.google } : {}),
      ...(seo.verification.bing ? { other: { "msvalidate.01": seo.verification.bing } } : {}),
    },
    ...(seo.indexable ? {} : { robots: { index: false, follow: false } }),
  };
}
