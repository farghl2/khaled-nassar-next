import type { TimelineEventRepository } from "../domain/repositories";
import type { StoryFile } from "../domain/story-file";
import { type Language, LANGUAGES } from "../domain/text";
import { type ArticleFactsById, languagePresence, type PublicEntry, publicEntries, updatesSummary } from "../domain/timeline";
import type { TimelineEvent } from "../domain/timeline-event";
import type { LinkedArticles } from "./ports/story-file-ports";

/** A file with everything its read rules need: its timeline, its linked articles and their facts. */
export interface FileSnapshot {
  file: StoryFile;
  events: TimelineEvent[];
  articleIds: string[];
  facts: ArticleFactsById;
}

/** What a reader sees of a file in one language (spec 05 §2.3, §2.6). */
export interface LanguageView {
  entries: PublicEntry[];
  listed: boolean;
  updates: { count: number; lastUpdatedAt: Date | null };
}

/** Loads files' timelines and linked-article facts in a few queries, for lists and pages. */
export class StoryFileReader {
  constructor(
    private readonly events: TimelineEventRepository,
    private readonly articles: LinkedArticles,
  ) {}

  /** `extraArticleIds` adds facts about other articles (e.g. key questions' supporting articles). */
  async snapshots(files: readonly StoryFile[], extraArticleIds: readonly string[] = []): Promise<FileSnapshot[]> {
    const fileIds = files.map((file) => file.props.id);
    const [events, links] = await Promise.all([this.events.listForFiles(fileIds), this.articles.linkedArticleIds(fileIds)]);
    const eventArticleIds = events.flatMap((event) => (event.props.articleId ? [event.props.articleId] : []));
    const allIds = [...new Set([...eventArticleIds, ...[...links.values()].flat(), ...extraArticleIds])];
    const facts = allIds.length > 0 ? await this.articles.facts(allIds) : new Map();
    return files.map((file) => ({
      file,
      events: events.filter((event) => event.props.storyFileId === file.props.id),
      articleIds: links.get(file.props.id) ?? [],
      facts,
    }));
  }

  async snapshot(file: StoryFile, extraArticleIds: readonly string[] = []): Promise<FileSnapshot> {
    return (await this.snapshots([file], extraArticleIds))[0]!;
  }
}

export function languageView(snapshot: FileSnapshot, language: Language): LanguageView {
  const entries = publicEntries(snapshot.events, snapshot.facts, language);
  return {
    entries,
    listed: languagePresence(snapshot.file, entries, language) === "listed",
    updates: updatesSummary(snapshot.file, entries, language),
  };
}

/** The languages a file is listed in on the site. */
export function listedIn(snapshot: FileSnapshot): Language[] {
  return LANGUAGES.filter((language) => languageView(snapshot, language).listed);
}
