import type { StoryFileRepository, TimelineEventRepository } from "../domain/repositories";
import { MAX_FILES_PER_ARTICLE, type StoryFile } from "../domain/story-file";
import { StoryFileClosedError, StoryFilesNotFoundError, StoryFilesPerArticleLimitError } from "../domain/story-file-errors";
import type { Language } from "../domain/text";
import { dashboardDay, latestForArticle, nextPositionOnDay } from "../domain/timeline";
import { TimelineEvent } from "../domain/timeline-event";
import type { IdGenerator } from "@/server/platform/ids/id-generator.port";
import type { ClockPort } from "@/server/platform/clock/clock.port";
import { languageView, type StoryFileReader } from "./story-file-reader";

/**
 * Used by the articles module inside its own use cases and transaction (spec 05 §4 "Used by the articles
 * module"). No actor: the articles module has already checked who may change the article.
 */

export type StoryFileRef = { id: string; slug: string | null; nameAr: string | null; nameEn: string | null; status: "draft" | "active" | "closed" };

/**
 * Checks the files an article is being linked to: at most 3, repeats removed, order kept. A closed file
 * can't take new articles, but an article already in it (`keepIds`) keeps its link.
 */
export class ResolveStoryFilesForLinking {
  constructor(private readonly files: StoryFileRepository) {}

  async execute(input: { storyFileIds: readonly string[]; keepIds: readonly string[] }): Promise<StoryFileRef[]> {
    const ids = [...new Set(input.storyFileIds)];
    if (ids.length > MAX_FILES_PER_ARTICLE) throw new StoryFilesPerArticleLimitError(MAX_FILES_PER_ARTICLE);
    const found = new Map((await this.files.findByIds(ids)).map((file) => [file.props.id, file]));
    const missing = ids.filter((id) => !found.has(id));
    if (missing.length > 0) throw new StoryFilesNotFoundError(missing);
    const closed = ids.filter((id) => found.get(id)!.props.status === "closed" && !input.keepIds.includes(id));
    if (closed.length > 0) throw new StoryFileClosedError(closed);
    return ids.map((id) => toRef(found.get(id)!));
  }
}

const toRef = (file: StoryFile): StoryFileRef => {
  const p = file.props;
  return { id: p.id, slug: p.slug, nameAr: p.nameAr, nameEn: p.nameEn, status: p.status };
};

/** Names and statuses of files an article is already in, in the article's order; unknown ids are skipped. */
export class GetStoryFileRefs {
  constructor(private readonly files: StoryFileRepository) {}

  async execute(storyFileIds: readonly string[]): Promise<StoryFileRef[]> {
    if (storyFileIds.length === 0) return [];
    const found = new Map((await this.files.findByIds(storyFileIds)).map((file) => [file.props.id, file]));
    return storyFileIds.flatMap((id) => {
      const file = found.get(id);
      return file ? [toRef(file)] : [];
    });
  }
}

/**
 * Keeps an article's linked timeline events in step with its files (spec 05 §2.2): a new link adds an
 * event at the end of the "Not published yet" group; a removed link removes it. Events of files still
 * linked keep their custom line, key and hidden. Doesn't refresh: the articles module does, after its commit.
 */
export class SyncArticleTimelineEvents {
  constructor(
    private readonly events: TimelineEventRepository,
    private readonly reader: StoryFileReader,
    private readonly files: StoryFileRepository,
    private readonly clock: ClockPort,
    private readonly ids: IdGenerator,
  ) {}

  async execute(input: { articleId: string; storyFileIds: readonly string[]; actorId: string }): Promise<{ addedTo: string[]; removedFrom: string[] }> {
    const current = await this.events.findLinked(input.articleId);
    const linkedFiles = current.map((event) => event.props.storyFileId);
    const removedFrom = linkedFiles.filter((id) => !input.storyFileIds.includes(id));
    const addedTo = input.storyFileIds.filter((id) => !linkedFiles.includes(id));
    await this.events.deleteLinked(input.articleId, removedFrom);
    for (const storyFileId of addedTo) {
      const file = (await this.files.findById(storyFileId))!;
      const snapshot = await this.reader.snapshot(file);
      const rows = snapshot.events.map((event) => ({ day: dashboardDay(event, snapshot.facts), position: event.props.position, createdAt: event.props.createdAt }));
      await this.events.save(
        TimelineEvent.createLinked({
          id: this.ids.newId(),
          storyFileId,
          articleId: input.articleId,
          position: nextPositionOnDay(rows, null),
          createdBy: input.actorId,
          now: this.clock.now(),
        }),
      );
    }
    return { addedTo, removedFrom };
  }
}

/** For the answer-readiness item "belongs to a story file, if one fits" (spec 05 §2.11). */
export class CountActiveStoryFiles {
  constructor(private readonly files: StoryFileRepository) {}

  async execute(): Promise<number> {
    return this.files.countActive();
  }
}

export type ArticleStoryFileContext = {
  /** The "Part of" strip: the first of the article's files listed in the language. */
  partOf: { id: string; slug: string; name: string };
  /** "Latest in this file": up to 3 entries other than the article's own. */
  latest: { day: string; line: string; articleSlug: string | null; isKey: boolean }[];
  /** Every listed file, for `isPartOf` in the article's structured data. */
  isPartOf: { slug: string; name: string }[];
};

/** What an article page shows of its files in one language (spec 05 §4, R-ART-06). Null when none is listed. */
export class GetArticleStoryFileContext {
  constructor(
    private readonly files: StoryFileRepository,
    private readonly reader: StoryFileReader,
  ) {}

  async execute(input: { articleId: string; storyFileIds: readonly string[]; language: Language }): Promise<ArticleStoryFileContext | null> {
    if (input.storyFileIds.length === 0) return null;
    const found = await this.files.findByIds(input.storyFileIds);
    const ordered = input.storyFileIds.flatMap((id) => found.filter((file) => file.props.id === id));
    const snapshots = await this.reader.snapshots(ordered);
    const listed = snapshots.flatMap((snapshot) => {
      const view = languageView(snapshot, input.language);
      const name = snapshot.file.name(input.language);
      return view.listed && snapshot.file.props.slug && name ? [{ snapshot, view, slug: snapshot.file.props.slug, name }] : [];
    });
    const first = listed[0];
    if (!first) return null;
    return {
      partOf: { id: first.snapshot.file.props.id, slug: first.slug, name: first.name },
      latest: latestForArticle(first.view.entries, input.articleId).map((entry) => ({ day: entry.day, line: entry.line, articleSlug: entry.articleSlug, isKey: entry.isKey })),
      isPartOf: listed.map(({ slug, name }) => ({ slug, name })),
    };
  }
}
