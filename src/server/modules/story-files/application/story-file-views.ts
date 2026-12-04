import type { KeyQuestion } from "../domain/key-question";
import type { StoryFile, StoryFileStatus } from "../domain/story-file";
import { type Language, LANGUAGES } from "../domain/text";
import { dashboardDay, orderTimeline, visibleIn } from "../domain/timeline";
import type { ImageSummary } from "./ports/story-file-ports";
import { type FileSnapshot, languageView, listedIn } from "./story-file-reader";

/** What the dashboard shows (spec 05 §5 "Shapes"). Dates are ISO strings, days YYYY-MM-DD. */

export type StoryFileOption = { id: string; nameAr: string | null; nameEn: string | null; status: StoryFileStatus };

export type StoryFileListItem = {
  id: string;
  slug: string | null;
  nameAr: string | null;
  nameEn: string | null;
  status: StoryFileStatus;
  image: ImageSummary | null;
  linkedArticles: number;
  updates: { ar: number; en: number };
  lastUpdatedAt: string | null;
  listedIn: Language[];
  refreshFailed: boolean;
};

export type TimelineEntryAdmin = {
  id: string;
  kind: "manual" | "linked";
  date: string | null;
  textAr: string | null;
  textEn: string | null;
  headline: { ar: string | null; en: string | null } | null;
  articleStatus: { language: Language; status: string }[];
  sourceAr: string | null;
  sourceEn: string | null;
  sourceUrl: string | null;
  isKey: boolean;
  isHidden: boolean;
  visibleIn: Language[];
  canMoveUp: boolean;
  canMoveDown: boolean;
  articleId: string | null;
};

export type KeyQuestionWarning = "NO_LINK_IN_AR" | "NO_LINK_IN_EN";

export type KeyQuestionAdmin = {
  id: string;
  questionAr: string | null;
  answerAr: string | null;
  questionEn: string | null;
  answerEn: string | null;
  supportingArticle: { id: string; title: string | null; publishedIn: Language[] };
  position: number;
  answerUpdatedAt: string;
  warnings: KeyQuestionWarning[];
};

export type StoryFileEditorView = {
  id: string;
  slug: string | null;
  nameAr: string | null;
  nameEn: string | null;
  descriptionAr: string | null;
  descriptionEn: string | null;
  whereAr: string | null;
  whereEn: string | null;
  whereUpdatedAt: string | null;
  status: StoryFileStatus;
  activatedAt: string | null;
  closedAt: string | null;
  refreshFailed: boolean;
  image: ImageSummary | null;
  imageId: string | null;
  readiness: { slug: boolean; image: boolean; ar: boolean; en: boolean; listedIn: Language[] };
  timeline: TimelineEntryAdmin[];
  questions: KeyQuestionAdmin[];
  articles: { id: string; title: string | null; perLanguage: { language: Language; status: string }[] }[];
  warnings: string[];
  can: { delete: boolean };
};

const iso = (date: Date | null) => (date ? date.toISOString() : null);

export function toOption(file: StoryFile): StoryFileOption {
  return { id: file.props.id, nameAr: file.props.nameAr, nameEn: file.props.nameEn, status: file.props.status };
}

export function toListItem(snapshot: FileSnapshot, images: Map<string, ImageSummary>): StoryFileListItem {
  const { file } = snapshot;
  const ar = languageView(snapshot, "ar");
  const en = languageView(snapshot, "en");
  const dates = [ar.updates.lastUpdatedAt, en.updates.lastUpdatedAt, file.props.whereUpdatedAt].filter((date): date is Date => date !== null);
  return {
    id: file.props.id,
    slug: file.props.slug,
    nameAr: file.props.nameAr,
    nameEn: file.props.nameEn,
    status: file.props.status,
    image: file.props.imageId ? (images.get(file.props.imageId) ?? null) : null,
    linkedArticles: snapshot.articleIds.length,
    updates: { ar: ar.updates.count, en: en.updates.count },
    lastUpdatedAt: dates.length > 0 ? new Date(Math.max(...dates.map((date) => date.getTime()))).toISOString() : null,
    listedIn: LANGUAGES.filter((language) => (language === "ar" ? ar : en).listed),
    refreshFailed: file.props.refreshFailedAt !== null,
  };
}

/** The timeline in dashboard order (§3.3): "Not published yet" first, then newest day first. */
export function toTimelineAdmin(snapshot: FileSnapshot): TimelineEntryAdmin[] {
  const rows = snapshot.events.map((event) => ({
    event,
    id: event.props.id,
    day: dashboardDay(event, snapshot.facts),
    position: event.props.position,
    createdAt: event.props.createdAt,
  }));
  const ordered = orderTimeline(rows);
  return ordered.map((row, index) => {
    const { event } = row;
    const article = event.props.articleId ? snapshot.facts.get(event.props.articleId) : undefined;
    const titleIn = (language: Language) => article?.translations.find((t) => t.language === language)?.title ?? null;
    const sameDay = (other: (typeof ordered)[number] | undefined) => Boolean(other && row.day !== null && other.day === row.day);
    return {
      id: event.props.id,
      kind: event.isLinked ? "linked" : "manual",
      date: row.day,
      textAr: event.props.textAr,
      textEn: event.props.textEn,
      headline: event.isLinked ? { ar: titleIn("ar"), en: titleIn("en") } : null,
      articleStatus: article ? article.translations.map((t) => ({ language: t.language, status: t.status })) : [],
      sourceAr: event.props.sourceAr,
      sourceEn: event.props.sourceEn,
      sourceUrl: event.props.sourceUrl,
      isKey: event.props.isKey,
      isHidden: event.props.isHidden,
      visibleIn: visibleIn(event, snapshot.facts),
      canMoveUp: sameDay(ordered[index - 1]),
      canMoveDown: sameDay(ordered[index + 1]),
      articleId: event.props.articleId,
    };
  });
}

export function toKeyQuestionAdmin(question: KeyQuestion, snapshot: FileSnapshot): KeyQuestionAdmin {
  const article = snapshot.facts.get(question.props.supportingArticleId);
  const publishedIn = LANGUAGES.filter((language) =>
    Boolean(article && !article.archived && article.translations.some((t) => t.language === language && t.published)),
  );
  const title = article?.translations.find((t) => t.title)?.title ?? null;
  const warnings = LANGUAGES.filter((language) => question.isShownIn(language) && !publishedIn.includes(language)).map(
    (language) => `NO_LINK_IN_${language.toUpperCase()}` as KeyQuestionWarning,
  );
  return {
    id: question.props.id,
    questionAr: question.props.questionAr,
    answerAr: question.props.answerAr,
    questionEn: question.props.questionEn,
    answerEn: question.props.answerEn,
    supportingArticle: { id: question.props.supportingArticleId, title, publishedIn },
    position: question.props.position,
    answerUpdatedAt: question.props.answerUpdatedAt.toISOString(),
    warnings,
  };
}

export function toEditorView(
  snapshot: FileSnapshot,
  questions: readonly KeyQuestion[],
  image: ImageSummary | null,
  warnings: readonly string[],
  canDelete: boolean,
): StoryFileEditorView {
  const { file } = snapshot;
  const p = file.props;
  return {
    id: p.id,
    slug: p.slug,
    nameAr: p.nameAr,
    nameEn: p.nameEn,
    descriptionAr: p.descriptionAr,
    descriptionEn: p.descriptionEn,
    whereAr: p.whereAr,
    whereEn: p.whereEn,
    whereUpdatedAt: iso(p.whereUpdatedAt),
    status: p.status,
    activatedAt: iso(p.activatedAt),
    closedAt: iso(p.closedAt),
    refreshFailed: p.refreshFailedAt !== null,
    image,
    imageId: p.imageId,
    readiness: { slug: Boolean(p.slug), image: Boolean(p.imageId), ar: file.isComplete("ar"), en: file.isComplete("en"), listedIn: listedIn(snapshot) },
    timeline: toTimelineAdmin(snapshot),
    questions: [...questions].sort((a, b) => a.props.position - b.props.position).map((question) => toKeyQuestionAdmin(question, snapshot)),
    articles: snapshot.articleIds.map((id) => {
      const article = snapshot.facts.get(id);
      return {
        id,
        title: article?.translations.find((t) => t.title)?.title ?? null,
        perLanguage: article ? article.translations.map((t) => ({ language: t.language, status: t.status })) : [],
      };
    }),
    warnings: [...warnings],
    can: { delete: canDelete && p.status === "draft" && p.activatedAt === null },
  };
}
