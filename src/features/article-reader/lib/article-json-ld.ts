import { SCHEMA_ORG_TYPE } from "@/shared/vocabulary/article-types";
import type { PublishedArticleView } from "@/shared/contracts/public-articles.contract";

/**
 * Structured data by article type (T-SEO-01, T-AI-02): headline, dates, language, author, image,
 * citation from "How we know", about/mentions from tags, speakable "What happened".
 * Publisher details come from site settings (spec 08); until then the site name is used.
 */
export function articleJsonLd(view: PublishedArticleView, url: string, siteName: string, isPartOf: readonly { name: string; url: string }[] = []): Record<string, unknown> {
  const entity = (tag: PublishedArticleView["tags"][number]) => ({
    "@type": tag.kind === "person" ? "Person" : tag.kind === "organisation" ? "Organization" : tag.kind === "place" ? "Place" : "Thing",
    name: tag.name,
    ...(tag.wikidataId ? { sameAs: `https://www.wikidata.org/wiki/${tag.wikidataId}` } : {}),
  });
  return {
    "@context": "https://schema.org",
    "@type": SCHEMA_ORG_TYPE[view.type],
    headline: view.title,
    description: view.metaDescription,
    inLanguage: view.language === "ar" ? "ar-KW" : "en-US",
    url,
    mainEntityOfPage: url,
    datePublished: view.publishedAt,
    dateModified: view.updatedAt ?? view.publishedAt,
    author: view.authors.map((author) => ({ "@type": "Person", name: author.name })),
    publisher: { "@type": "NewsMediaOrganization", name: siteName },
    ...(view.featuredImage ? { image: [view.featuredImage.url] } : {}),
    articleSection: view.section.name,
    ...(view.sources.length ? { citation: view.sources.map((source) => (source.url ? { "@type": "CreativeWork", name: source.description, url: source.url } : source.description)) } : {}),
    ...(view.tags.length ? { about: view.tags.filter((tag) => tag.kind !== "topic").map(entity), keywords: view.tags.map((tag) => tag.name).join(", ") } : {}),
    // The story files the article belongs to (spec 05 §8).
    ...(isPartOf.length ? { isPartOf: isPartOf.map((file) => ({ "@type": "CollectionPage", name: file.name, url: file.url })) } : {}),
    speakable: { "@type": "SpeakableSpecification", cssSelector: ["#what-happened"] },
  };
}
