/** What the public story file pages read (spec 05 §4 "Public reads"). Dates are ISO strings, days YYYY-MM-DD. */

export type PublicStoryFileImage = { id: string; url: string; width: number; height: number; altAr: string | null; altEn: string | null; credit: string | null; dominantColor: string | null };

export type PublicStoryFileCard = {
  id: string;
  slug: string;
  name: string;
  where: string;
  status: "active" | "closed";
  image: PublicStoryFileImage | null;
  updates: number;
  lastUpdatedAt: string | null;
  closedAt: string | null;
};

export type PublicKeyQuestion = { id: string; question: string; answer: string; answerUpdatedAt: string; articleSlug: string | null };

export type PublicTimelineEntry = { id: string; day: string; line: string; isKey: boolean; articleSlug: string | null; sourceName: string | null; sourceUrl: string | null };

export type PublicStoryFileView = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  where: string;
  whereUpdatedAt: string | null;
  status: "active" | "closed";
  closedAt: string | null;
  image: PublicStoryFileImage | null;
  updates: { count: number; lastUpdatedAt: string | null };
  questions: PublicKeyQuestion[];
  timeline: PublicTimelineEntry[];
  /** For hreflang and the language switch: the other language has this file too. */
  listedInOtherLanguage: boolean;
};
