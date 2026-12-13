import type { PublicBriefPageView } from "../types/brief-reader.types";

const IN_LANGUAGE = { ar: "ar-KW", en: "en-US" } as const;

/** The CSS class on each "What happened" line, read aloud by assistants (`speakable`). */
export const SPEAKABLE_CLASS = "brief-what-happened";

/**
 * `NewsArticle` for a brief page (spec 06 §2.14, T-AI-02): `speakable` on the "What happened" lines, each
 * linked article as a `mentions` entry, and an `AudioObject` once the brief has audio (phase 2).
 */
export function briefJsonLd(input: {
  siteUrl: string;
  path: string;
  headline: string;
  description: string;
  brief: PublicBriefPageView;
  publisher: Record<string, unknown>;
  author: Record<string, unknown>;
}): Record<string, unknown> {
  const { brief } = input;
  const url = new URL(input.path, input.siteUrl).toString();
  const mentions = brief.items.flatMap((item) =>
    item.article ? [{ "@type": "NewsArticle", headline: item.article.title, url: new URL(`/${brief.language}/articles/${item.article.slug}`, input.siteUrl).toString() }] : [],
  );
  return {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: input.headline,
    description: input.description,
    inLanguage: IN_LANGUAGE[brief.language],
    url,
    mainEntityOfPage: url,
    datePublished: brief.publishedAt,
    dateModified: brief.updatedAt,
    author: input.author,
    publisher: input.publisher,
    articleBody: brief.items.map((item) => `${item.whatHappened} ${item.whyItMatters}`).join("\n"),
    speakable: { "@type": "SpeakableSpecification", cssSelector: [`.${SPEAKABLE_CLASS}`] },
    ...(mentions.length > 0 ? { mentions } : {}),
    ...(brief.audio
      ? { audio: { "@type": "AudioObject", contentUrl: brief.audio.url, encodingFormat: "audio/mpeg", ...(brief.audio.durationSeconds ? { duration: `PT${brief.audio.durationSeconds}S` } : {}) } }
      : {}),
  };
}
