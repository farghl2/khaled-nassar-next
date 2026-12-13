/**
 * What the public brief pages show (spec 06 §8.3). The pages pass the brief module's public views
 * (GetPublicBrief, GetHomeBrief, ListPublicBriefs); these types describe the parts drawn here.
 * Days are YYYY-MM-DD in Kuwait time, instants ISO strings.
 */
export type BriefLanguage = "ar" | "en";

export type PublicBriefItemView = {
  position: number;
  whatHappened: string;
  whyItMatters: string;
  myTake: string | null;
  /** "Continue reading", only while the article is published in the brief's language. */
  article: { slug: string; title: string } | null;
};

export type PublicBriefPageView = {
  language: BriefLanguage;
  briefDate: string;
  /** False when today's brief isn't out yet and this is the latest one (F-R05 B1). */
  isToday: boolean;
  publishedAt: string;
  updatedAt: string;
  items: PublicBriefItemView[];
  audio: { url: string; durationSeconds: number | null } | null;
};

export type BriefArchiveEntry = { briefDate: string; itemCount: number };

export type HomeBriefView = { briefDate: string; isToday: boolean; lines: string[]; itemCount: number };
