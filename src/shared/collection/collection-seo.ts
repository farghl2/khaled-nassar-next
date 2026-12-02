import type { Metadata } from "next";

type Language = "ar" | "en";
const OG_LOCALE: Record<Language, string> = { ar: "ar_KW", en: "en_US" };
const IN_LANGUAGE: Record<Language, string> = { ar: "ar-KW", en: "en-US" };
const ABOUT_TYPE = { person: "Person", organisation: "Organization", place: "Place", topic: "Thing" } as const;

/**
 * Metadata of a section, tag or opinion page (T-SEO-01, spec 04 §8): canonical is the plain page; hreflang
 * lists the other language only when that page exists (§2.10); filtered, later or empty pages are noindex.
 * The layout's title template adds the site name.
 */
export function collectionMetadata(input: {
  language: Language;
  title: string;
  description: string;
  path: string;
  otherLanguagePath: string | null;
  indexable: boolean;
}): Metadata {
  const other: Language = input.language === "ar" ? "en" : "ar";
  const languages: Record<string, string> = { [input.language]: input.path };
  if (input.otherLanguagePath) languages[other] = input.otherLanguagePath;
  const arabicPath = input.language === "ar" ? input.path : input.otherLanguagePath;
  if (arabicPath && input.otherLanguagePath) languages["x-default"] = arabicPath;
  return {
    title: input.title,
    description: input.description,
    alternates: { canonical: input.path, languages },
    openGraph: { type: "website", locale: OG_LOCALE[input.language], url: input.path, title: input.title, description: input.description },
    twitter: { card: "summary_large_image", title: input.title, description: input.description },
    robots: { index: input.indexable, follow: true },
  };
}

/** CollectionPage + BreadcrumbList; a tag page says what it is about, with its Wikidata link (T-AI-02). */
export function collectionJsonLd(input: {
  siteUrl: string;
  language: Language;
  path: string;
  name: string;
  description: string;
  breadcrumbs: { name: string; path: string }[];
  about?: { kind: keyof typeof ABOUT_TYPE; name: string; wikidataId: string | null };
}) {
  const url = new URL(input.path, input.siteUrl).toString();
  const page: Record<string, unknown> = { "@type": "CollectionPage", "@id": url, url, name: input.name, description: input.description, inLanguage: IN_LANGUAGE[input.language] };
  if (input.about) {
    page.about = {
      "@type": ABOUT_TYPE[input.about.kind],
      name: input.about.name,
      ...(input.about.wikidataId ? { sameAs: `https://www.wikidata.org/wiki/${input.about.wikidataId}` } : {}),
    };
  }
  const breadcrumbs = {
    "@type": "BreadcrumbList",
    itemListElement: input.breadcrumbs.map((crumb, index) => ({ "@type": "ListItem", position: index + 1, name: crumb.name, item: new URL(crumb.path, input.siteUrl).toString() })),
  };
  return { "@context": "https://schema.org", "@graph": [page, breadcrumbs] } as const;
}
