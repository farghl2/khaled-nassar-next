import type { KeyQuestionRepository, StoryFileRepository } from "../domain/repositories";
import type { StoryFile } from "../domain/story-file";
import type { Language } from "../domain/text";
import type { PublicStoryFileCard, PublicStoryFileView } from "@/shared/contracts/public-story-files.contract";
import type { ImageSummary, StoryFileMedia, StoryFileRedirects } from "./ports/story-file-ports";

export type { PublicKeyQuestion, PublicStoryFileCard, PublicStoryFileView, PublicTimelineEntry } from "@/shared/contracts/public-story-files.contract";
import { type FileSnapshot, languageView, type LanguageView, type StoryFileReader } from "./story-file-reader";

/**
 * Public reads (spec 05 §4 "Public reads"): no actor; the site's server components call them through
 * the composition root and cache them by tag (§7). A file shows in a language only when it is public,
 * complete in that language and has at least one visible entry there (§2.3).
 */

const CLOSED_PAGE_SIZE = 12;

export type GetPublicStoryFileResult =
  | { kind: "live"; file: PublicStoryFileView }
  | { kind: "redirect"; to: string }
  | { kind: "not_in_language" }
  | { kind: "missing" };

const iso = (date: Date | null) => (date ? date.toISOString() : null);
const other = (language: Language): Language => (language === "ar" ? "en" : "ar");
const text = (file: StoryFile, field: "where" | "description", language: Language) => file.props[`${field}${language === "ar" ? "Ar" : "En"}`];

type Listed = { snapshot: FileSnapshot; view: LanguageView };

async function listedFiles(files: StoryFileRepository, reader: StoryFileReader, language: Language): Promise<Listed[]> {
  const snapshots = await reader.snapshots(await files.listPublic());
  return snapshots.map((snapshot) => ({ snapshot, view: languageView(snapshot, language) })).filter(({ view }) => view.listed);
}

function toCard({ snapshot, view }: Listed, language: Language, images: Map<string, ImageSummary>): PublicStoryFileCard {
  const p = snapshot.file.props;
  return {
    id: p.id,
    slug: p.slug!,
    name: snapshot.file.name(language)!,
    where: text(snapshot.file, "where", language)!,
    status: p.status === "closed" ? "closed" : "active",
    image: p.imageId ? (images.get(p.imageId) ?? null) : null,
    updates: view.updates.count,
    lastUpdatedAt: iso(view.updates.lastUpdatedAt),
    closedAt: iso(p.closedAt),
  };
}

const byLastUpdated = (a: Listed, b: Listed) => (b.view.updates.lastUpdatedAt?.getTime() ?? 0) - (a.view.updates.lastUpdatedAt?.getTime() ?? 0);

async function imagesOf(media: StoryFileMedia, listed: readonly Listed[]) {
  const ids = listed.flatMap(({ snapshot }) => (snapshot.file.props.imageId ? [snapshot.file.props.imageId] : []));
  return ids.length > 0 ? media.summaries(ids) : new Map<string, ImageSummary>();
}

/** `/{language}/files`: every active file, newest update first; closed files newest closed first, 12 a page. */
export class ListPublicStoryFiles {
  constructor(
    private readonly files: StoryFileRepository,
    private readonly reader: StoryFileReader,
    private readonly media: StoryFileMedia,
  ) {}

  async execute(input: { language: Language; closedPage?: number }): Promise<{ active: PublicStoryFileCard[]; closed: PublicStoryFileCard[]; closedMeta: { page: number; pageSize: number; total: number } }> {
    const page = Math.max(1, Math.floor(input.closedPage ?? 1));
    const listed = await listedFiles(this.files, this.reader, input.language);
    const active = listed.filter(({ snapshot }) => snapshot.file.props.status === "active").sort(byLastUpdated);
    const closedAll = listed
      .filter(({ snapshot }) => snapshot.file.props.status === "closed")
      .sort((a, b) => (b.snapshot.file.props.closedAt?.getTime() ?? 0) - (a.snapshot.file.props.closedAt?.getTime() ?? 0));
    // "Load more" shows the first 12 × page closed files (works without JavaScript).
    const closed = closedAll.slice(0, CLOSED_PAGE_SIZE * page);
    const images = await imagesOf(this.media, [...active, ...closed]);
    return {
      active: active.map((entry) => toCard(entry, input.language, images)),
      closed: closed.map((entry) => toCard(entry, input.language, images)),
      closedMeta: { page, pageSize: CLOSED_PAGE_SIZE, total: closedAll.length },
    };
  }
}

/** Active files listed in a language, newest update first: for the home block, search and `llms.txt`. */
export class ListActiveStoryFiles {
  constructor(
    private readonly files: StoryFileRepository,
    private readonly reader: StoryFileReader,
    private readonly media: StoryFileMedia,
  ) {}

  async execute(input: { language: Language; limit?: number }): Promise<PublicStoryFileCard[]> {
    const limit = Math.min(Math.max(1, input.limit ?? 6), 12);
    const active = (await listedFiles(this.files, this.reader, input.language)).filter(({ snapshot }) => snapshot.file.props.status === "active").sort(byLastUpdated).slice(0, limit);
    const images = await imagesOf(this.media, active);
    return active.map((entry) => toCard(entry, input.language, images));
  }
}

/** Sitemap entries: files listed in the language with their last update. */
export class ListStoryFileSitemapEntries {
  constructor(
    private readonly files: StoryFileRepository,
    private readonly reader: StoryFileReader,
  ) {}

  async execute(input: { language: Language }): Promise<{ slug: string; lastModified: Date | null }[]> {
    return (await listedFiles(this.files, this.reader, input.language)).map(({ snapshot, view }) => ({ slug: snapshot.file.props.slug!, lastModified: view.updates.lastUpdatedAt }));
  }
}

/** `/{language}/files/{slug}` (spec 05 §4): live, an old slug's redirect, not in this language, or missing. */
export class GetPublicStoryFile {
  constructor(
    private readonly files: StoryFileRepository,
    private readonly questions: KeyQuestionRepository,
    private readonly reader: StoryFileReader,
    private readonly media: StoryFileMedia,
    private readonly redirects: StoryFileRedirects,
  ) {}

  async execute(input: { slug: string; language: Language }): Promise<GetPublicStoryFileResult> {
    const { language } = input;
    const file = await this.files.findBySlug(input.slug);
    if (!file || file.props.status === "draft") {
      const to = file ? null : await this.redirects.find(`/${language}/files/${input.slug}`);
      return to ? { kind: "redirect", to } : { kind: "missing" };
    }
    const questions = (await this.questions.listForFile(file.props.id)).sort((a, b) => a.props.position - b.props.position);
    const snapshot = await this.reader.snapshot(
      file,
      questions.map((question) => question.props.supportingArticleId),
    );
    const view = languageView(snapshot, language);
    if (!view.listed) return { kind: "not_in_language" };
    const images = file.props.imageId ? await this.media.summaries([file.props.imageId]) : new Map<string, ImageSummary>();
    const suffix = language === "ar" ? "Ar" : "En";

    return {
      kind: "live",
      file: {
        id: file.props.id,
        slug: file.props.slug!,
        name: file.name(language)!,
        description: text(file, "description", language),
        where: text(file, "where", language)!,
        whereUpdatedAt: iso(file.props.whereUpdatedAt),
        status: file.props.status === "closed" ? "closed" : "active",
        closedAt: iso(file.props.closedAt),
        image: file.props.imageId ? (images.get(file.props.imageId) ?? null) : null,
        updates: { count: view.updates.count, lastUpdatedAt: iso(view.updates.lastUpdatedAt) },
        questions: questions
          .filter((question) => question.isShownIn(language))
          .map((question) => {
            const article = snapshot.facts.get(question.props.supportingArticleId);
            const published = article && !article.archived && article.translations.some((t) => t.language === language && t.published);
            return {
              id: question.props.id,
              question: question.props[`question${suffix}`]!,
              answer: question.props[`answer${suffix}`]!,
              answerUpdatedAt: question.props.answerUpdatedAt.toISOString(),
              articleSlug: published ? article.slug : null,
            };
          }),
        timeline: view.entries.map((entry) => ({ id: entry.id, day: entry.day, line: entry.line, isKey: entry.isKey, articleSlug: entry.articleSlug, sourceName: entry.sourceName, sourceUrl: entry.sourceUrl })),
        listedInOtherLanguage: languageView(snapshot, other(language)).listed,
      },
    };
  }
}

/** Ids of the articles in a file, for analytics (spec 11). */
export class ListStoryFileArticleIds {
  constructor(private readonly reader: StoryFileReader, private readonly files: StoryFileRepository) {}

  async execute(input: { storyFileId: string }): Promise<string[]> {
    const file = await this.files.findById(input.storyFileId);
    return file ? (await this.reader.snapshot(file)).articleIds : [];
  }
}
