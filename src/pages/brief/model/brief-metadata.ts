import type { Metadata } from "next";
import type { Language } from "@/shared/config/languages";

const OG_LOCALE: Record<Language, string> = { ar: "ar_KW", en: "en_US" };

/**
 * Metadata of the brief pages (T-SEO-01, spec 06 §1): canonical is the dated page, no hreflang (each brief is
 * written for one language). The layout's title template adds the site name.
 */
export function briefMetadata(input: { language: Language; title: string; description: string; canonical: string; indexable: boolean; type?: "article" | "website" }): Metadata {
  return {
    title: input.title,
    description: input.description,
    alternates: { canonical: input.canonical },
    openGraph: { type: input.type ?? "article", locale: OG_LOCALE[input.language], url: input.canonical, title: input.title, description: input.description },
    twitter: { card: "summary_large_image", title: input.title, description: input.description },
    robots: { index: input.indexable, follow: true },
  };
}
