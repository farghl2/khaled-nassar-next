import type { LiveFeedUpdate } from "./live-feed";

const IN_LANGUAGE = { ar: "ar-KW", en: "en-US" } as const;
/** Google reads the latest updates; 20 keeps the page light (spec 06 §2.14). */
const UPDATES_IN_DATA = 20;

/**
 * `LiveBlogPosting` for a live page (spec 06 §2.14, T-AI-02): coverage start and end, and the latest 20 updates
 * as `BlogPosting` items with `datePublished` and `articleBody`.
 */
export function liveJsonLd(input: {
  siteUrl: string;
  path: string;
  title: string;
  description: string;
  language: "ar" | "en";
  startedAt: string;
  endedAt: string | null;
  updatedAt: string;
  updates: readonly LiveFeedUpdate[];
  publisher: Record<string, unknown>;
  author: Record<string, unknown>;
}): Record<string, unknown> {
  const url = new URL(input.path, input.siteUrl).toString();
  return {
    "@context": "https://schema.org",
    "@type": "LiveBlogPosting",
    headline: input.title,
    description: input.description,
    inLanguage: IN_LANGUAGE[input.language],
    url,
    mainEntityOfPage: url,
    datePublished: input.startedAt,
    dateModified: input.updatedAt,
    coverageStartTime: input.startedAt,
    ...(input.endedAt ? { coverageEndTime: input.endedAt } : {}),
    author: input.author,
    publisher: input.publisher,
    liveBlogUpdate: input.updates.slice(0, UPDATES_IN_DATA).map((update) => ({
      "@type": "BlogPosting",
      headline: update.text.slice(0, 110),
      articleBody: update.text,
      datePublished: update.postedAt,
      ...(update.editedAt ? { dateModified: update.editedAt } : {}),
      url: `${url}#update-${update.id}`,
      ...(update.image ? { image: update.image.url } : {}),
    })),
  };
}
