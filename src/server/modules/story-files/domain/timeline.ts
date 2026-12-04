import type { StoryFile } from "./story-file";
import { TimelineMoveNotAllowedError } from "./story-file-errors";
import type { TimelineEvent } from "./timeline-event";
import { kuwaitDay, type Language, LANGUAGES } from "./text";

/**
 * Read rules of the timeline (spec 05 §3.3, §3.5). Pure functions over events and the facts the
 * articles module gives about linked articles, so the same rules serve the dashboard and the site.
 */

/** What the articles module says about a linked article (the `LinkedArticles` port, §4). */
export interface LinkedArticleFacts {
  articleId: string;
  slug: string | null;
  archived: boolean;
  /** `status` is the translation's workflow status, shown in the dashboard; `published` decides what readers see. */
  translations: readonly { language: Language; status: string; published: boolean; title: string | null; firstPublishedAt: Date | null }[];
}

export type ArticleFactsById = ReadonlyMap<string, LinkedArticleFacts>;

function publishedTranslation(article: LinkedArticleFacts | undefined, language: Language) {
  if (!article || article.archived) return null;
  const translation = article.translations.find((t) => t.language === language);
  return translation?.published && translation.firstPublishedAt ? translation : null;
}

const textIn = (event: TimelineEvent, language: Language) => (language === "ar" ? event.props.textAr : event.props.textEn);

/** Languages a reader sees the entry in (§3.3 "Visible in L"). */
export function visibleIn(event: TimelineEvent, articles: ArticleFactsById): Language[] {
  if (event.props.isHidden) return [];
  if (!event.isLinked) return LANGUAGES.filter((language) => Boolean(textIn(event, language)));
  const article = articles.get(event.props.articleId!);
  return LANGUAGES.filter((language) => publishedTranslation(article, language) !== null);
}

/** The day the dashboard sorts by: a manual event's date, a linked event's earliest first-publish day, or null (not published yet). */
export function dashboardDay(event: TimelineEvent, articles: ArticleFactsById): string | null {
  if (!event.isLinked) return event.props.eventDate;
  const article = articles.get(event.props.articleId!);
  const days = (article?.translations ?? []).flatMap((t) => (t.firstPublishedAt ? [kuwaitDay(t.firstPublishedAt)] : []));
  return days.length > 0 ? days.sort()[0]! : null;
}

export interface Orderable {
  day: string | null;
  position: number;
  createdAt: Date;
}

/**
 * Timeline order (§2.5): entries without a day first (the dashboard's "Not published yet" group),
 * then newest day first; within a day by position; then newest created first.
 */
export function orderTimeline<T extends Orderable>(entries: readonly T[]): T[] {
  return [...entries].sort((a, b) => {
    if (a.day !== b.day) {
      if (a.day === null) return -1;
      if (b.day === null) return 1;
      return a.day < b.day ? 1 : -1;
    }
    if (a.position !== b.position) return a.position - b.position;
    return b.createdAt.getTime() - a.createdAt.getTime();
  });
}

/** The position for a new entry at the end of its day (or of the "Not published yet" group). */
export function nextPositionOnDay(entries: readonly Orderable[], day: string | null): number {
  return entries.filter((entry) => entry.day === day).reduce((max, entry) => Math.max(max, entry.position), 0) + 1;
}

/**
 * Moves an entry up or down within its own day (§3.3). Returns the new positions (1…n) of that
 * day's entries, by id. At the edge of a day, or for an entry without a day, the move is refused.
 */
export function moveWithinDay<T extends Orderable & { id: string }>(entries: readonly T[], id: string, direction: "up" | "down"): Map<string, number> {
  const ordered = orderTimeline(entries);
  const index = ordered.findIndex((entry) => entry.id === id);
  const entry = ordered[index];
  if (!entry || entry.day === null) throw new TimelineMoveNotAllowedError();
  const neighbourIndex = direction === "up" ? index - 1 : index + 1;
  const neighbour = ordered[neighbourIndex];
  if (!neighbour || neighbour.day !== entry.day) throw new TimelineMoveNotAllowedError();
  const sameDay = ordered.filter((other) => other.day === entry.day);
  const from = sameDay.indexOf(entry);
  const to = sameDay.indexOf(neighbour);
  [sameDay[from], sameDay[to]] = [sameDay[to]!, sameDay[from]!];
  return new Map(sameDay.map((other, position) => [other.id, position + 1]));
}

/** One entry as a reader sees it in a language. */
export interface PublicEntry extends Orderable {
  id: string;
  day: string;
  line: string;
  isKey: boolean;
  articleId: string | null;
  articleSlug: string | null;
  sourceName: string | null;
  sourceUrl: string | null;
}

/** The entries visible in a language, newest first (R-FILE-01). */
export function publicEntries(events: readonly TimelineEvent[], articles: ArticleFactsById, language: Language): PublicEntry[] {
  const entries: PublicEntry[] = [];
  for (const event of events) {
    if (!visibleIn(event, articles).includes(language)) continue;
    const base = { id: event.props.id, position: event.props.position, createdAt: event.props.createdAt, isKey: event.props.isKey };
    if (event.isLinked) {
      const article = articles.get(event.props.articleId!)!;
      const translation = publishedTranslation(article, language)!;
      entries.push({
        ...base,
        day: kuwaitDay(translation.firstPublishedAt!),
        line: textIn(event, language) ?? translation.title ?? "",
        articleId: article.articleId,
        articleSlug: article.slug,
        sourceName: null,
        sourceUrl: null,
      });
    } else {
      entries.push({
        ...base,
        day: event.props.eventDate!,
        line: textIn(event, language)!,
        articleId: null,
        articleSlug: null,
        sourceName: language === "ar" ? event.props.sourceAr : event.props.sourceEn,
        sourceUrl: event.props.sourceUrl,
      });
    }
  }
  return orderTimeline(entries);
}

/**
 * Whether a file shows on a language's pages (§2.3): public, complete in the language, and with at
 * least one visible entry there. Drafts are never listed.
 */
export function languagePresence(file: StoryFile, entries: readonly PublicEntry[], language: Language): "listed" | "not_in_language" {
  if (file.props.status === "draft") return "not_in_language";
  return file.isComplete(language) && entries.length > 0 ? "listed" : "not_in_language";
}

/** Start of a Kuwait day as an instant. */
export const startOfKuwaitDay = (day: string) => new Date(`${day}T00:00:00+03:00`);

/**
 * Updates count and last-updated date in a language (§2.6): every visible entry is an update; the
 * date is the later of the newest entry's day and the "Where things stand" date.
 */
export function updatesSummary(file: StoryFile, entries: readonly PublicEntry[], language: Language): { count: number; lastUpdatedAt: Date | null } {
  const newest = entries.reduce<string | null>((latest, entry) => (latest === null || entry.day > latest ? entry.day : latest), null);
  const candidates = [newest ? startOfKuwaitDay(newest) : null, file.isComplete(language) ? file.props.whereUpdatedAt : null].filter(
    (date): date is Date => date !== null,
  );
  const lastUpdatedAt = candidates.length > 0 ? new Date(Math.max(...candidates.map((date) => date.getTime()))) : null;
  return { count: entries.length, lastUpdatedAt };
}

/** "Latest in this file" under an article (R-ART-06): the 3 newest entries other than the article's own. */
export function latestForArticle(entries: readonly PublicEntry[], articleId: string, limit = 3): PublicEntry[] {
  return entries.filter((entry) => entry.articleId !== articleId).slice(0, limit);
}
