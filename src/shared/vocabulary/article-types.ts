/**
 * Shared vocabulary: article types (user stories, "Content structure"; spec 03 §3.5). Used by the
 * articles module, the dashboard filters and spec 04's section, tag and opinion pages.
 */
export const ARTICLE_TYPES = [
  "news",
  "breaking",
  "analysis",
  "opinion",
  "interview",
  "report",
  "investigation",
  "explainer",
] as const;

export type ArticleType = (typeof ARTICLE_TYPES)[number];

export function isArticleType(value: string): value is ArticleType {
  return (ARTICLE_TYPES as readonly string[]).includes(value);
}

/** schema.org type per article type (T-AI-02). */
export const SCHEMA_ORG_TYPE: Record<ArticleType, string> = {
  news: "NewsArticle",
  breaking: "NewsArticle",
  interview: "NewsArticle",
  analysis: "AnalysisNewsArticle",
  opinion: "OpinionNewsArticle",
  explainer: "BackgroundNewsArticle",
  report: "ReportageNewsArticle",
  investigation: "ReportageNewsArticle",
};

/** Types whose "How we know" sources are required before publishing (R-ART-03). */
export const TYPES_NEEDING_SOURCES: readonly ArticleType[] = ["report", "investigation"];

/** Type labels in both languages (the prototype's wording). */
export const ARTICLE_TYPE_LABELS: Record<ArticleType, { ar: string; en: string }> = {
  news: { ar: "خبر", en: "News" },
  breaking: { ar: "عاجل", en: "Breaking" },
  analysis: { ar: "تحليل", en: "Analysis" },
  opinion: { ar: "رأي", en: "Opinion" },
  interview: { ar: "حوار", en: "Interview" },
  report: { ar: "تقرير", en: "Report" },
  investigation: { ar: "تحقيق", en: "Investigation" },
  explainer: { ar: "شرح", en: "Explainer" },
};
