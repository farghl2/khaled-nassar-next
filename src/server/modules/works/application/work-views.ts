import { shownIn, type BilingualText, type Language, type ShownText } from "../domain/bilingual-text";
import type { Review } from "../domain/review";
import type { WorkKind } from "@/shared/vocabulary/works";
import { rolesFor, type Work } from "../domain/work";
import type { CoverImage } from "./ports/works-ports";

/** A work in the dashboard (A-WORK-01). */
export type WorkView = {
  id: string;
  title: BilingualText;
  author: BilingualText;
  publisher: BilingualText;
  genre: BilingualText;
  year: number;
  bookLanguage: Language;
  pages: number | null;
  kinds: WorkKind[];
  note: BilingualText;
  coverMediaId: string | null;
  cover: CoverImage | null;
  coverHue: number;
  link: string | null;
  isVisible: boolean;
  isFeatured: boolean;
  position: number;
  linkedReviews: number;
  updatedAt: string;
};

export function workView(work: Work, covers: Map<string, CoverImage>, linkedReviews: number): WorkView {
  const p = work.props;
  return {
    id: p.id,
    title: p.title,
    author: p.author,
    publisher: p.publisher,
    genre: p.genre,
    year: p.year,
    bookLanguage: p.bookLanguage,
    pages: p.pages,
    kinds: p.kinds,
    note: p.note,
    coverMediaId: p.coverMediaId,
    cover: p.coverMediaId ? (covers.get(p.coverMediaId) ?? null) : null,
    coverHue: p.coverHue,
    link: p.link,
    isVisible: p.isVisible,
    isFeatured: p.isFeatured,
    position: p.position,
    linkedReviews,
    updatedAt: p.updatedAt.toISOString(),
  };
}

/** A review in the dashboard (A-WORK-02), with its book's title. */
export type ReviewView = {
  id: string;
  workId: string | null;
  workTitle: string | null;
  reviewerName: BilingualText;
  reviewerRole: BilingualText;
  quote: BilingualText;
  reviewDate: string;
  hasPermission: boolean;
  permissionRecordedAt: string | null;
  isVisible: boolean;
  isPinned: boolean;
  position: number;
  source: string;
  updatedAt: string;
};

export function reviewView(review: Review, workTitle: string | null): ReviewView {
  const p = review.props;
  return {
    id: p.id,
    workId: p.workId,
    workTitle,
    reviewerName: p.reviewerName,
    reviewerRole: p.reviewerRole,
    quote: p.quote,
    reviewDate: p.reviewDate,
    hasPermission: p.hasPermission,
    permissionRecordedAt: p.permissionRecordedAt?.toISOString() ?? null,
    isVisible: p.isVisible,
    isPinned: p.isPinned,
    position: p.position,
    source: p.source,
    updatedAt: p.updatedAt.toISOString(),
  };
}

/** The title the dashboard names a work by: the book's own language. */
export function workTitle(work: Work): string {
  return work.props.title[work.props.bookLanguage];
}

/** A work on the public pages (R-WORK-01): each text in the page language or its fallback. */
export type PublicWork = {
  id: string;
  title: ShownText;
  author: ShownText;
  publisher: ShownText | null;
  genre: ShownText | null;
  note: ShownText | null;
  year: number;
  bookLanguage: Language;
  pages: number | null;
  kinds: WorkKind[];
  roles: ("editor" | "contributor")[];
  cover: { url: string; width: number; height: number; alt: string } | null;
  coverHue: number;
  link: string | null;
  isFeatured: boolean;
};

export function publicWork(work: Work, language: Language, covers: Map<string, CoverImage>): PublicWork {
  const p = work.props;
  const own = p.bookLanguage;
  const cover = p.coverMediaId ? covers.get(p.coverMediaId) : undefined;
  const title = shownIn(p.title, language, own) as ShownText;
  return {
    id: p.id,
    title,
    author: shownIn(p.author, language, own) as ShownText,
    publisher: shownIn(p.publisher, language),
    genre: shownIn(p.genre, language),
    note: shownIn(p.note, language),
    year: p.year,
    bookLanguage: own,
    pages: p.pages,
    kinds: p.kinds,
    roles: rolesFor(p.kinds),
    cover: cover ? { url: cover.url, width: cover.width, height: cover.height, alt: (language === "ar" ? cover.altAr : cover.altEn) ?? title.text } : null,
    coverHue: p.coverHue,
    link: p.link,
    isFeatured: p.isFeatured,
  };
}

/** A review on the public pages (R-WORK-02). */
export type PublicReview = {
  id: string;
  name: ShownText;
  role: ShownText | null;
  quote: ShownText;
  reviewDate: string;
  work: { id: string; title: ShownText } | null;
};

export function publicReview(review: Review, language: Language, works: Map<string, Work>): PublicReview {
  const p = review.props;
  const work = p.workId ? works.get(p.workId) : undefined;
  return {
    id: p.id,
    name: shownIn(p.reviewerName, language) as ShownText,
    role: shownIn(p.reviewerRole, language),
    quote: shownIn(p.quote, language) as ShownText,
    reviewDate: p.reviewDate,
    work: work && work.props.isVisible ? { id: work.id, title: shownIn(work.props.title, language, work.props.bookLanguage) as ShownText } : null,
  };
}
