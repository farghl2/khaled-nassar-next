import type { KeyQuestionRepository, StoryFileRepository } from "../domain/repositories";
import type { StoryFile } from "../domain/story-file";
import type { Language } from "../domain/text";
import { languageView, type StoryFileReader } from "./story-file-reader";

/** A public story file in one language, as site search indexes it (spec 09 §2.12, "Needs from other specs"). */
export type StoryFileForSearch = {
  sourceId: string;
  language: Language;
  title: string;
  summary: string;
  bodyText: string;
  sectionId: null;
  articleType: null;
  tagNames: string[];
  publishedAt: Date;
  path: string;
  imageMediaId: string | null;
  updatedAt: Date;
};

/** Which files changed after a time (the file row, its key questions or its timeline). */
export interface StoryFileChangeFeed {
  changedSince(since: Date, limit: number): Promise<{ sourceId: string; changedAt: Date }[]>;
}

const isPublic = (file: StoryFile) => (file.props.status === "active" || file.props.status === "closed") && file.props.slug !== null;

/**
 * The story-files module's side of spec 09's search (the ArticlesForBrief pattern): read-only. A file is
 * searchable in a language when it is listed there on the site; its text is the name, "where things stand",
 * the description and the key questions with their answers.
 */
export class StoryFilesForSearch {
  constructor(
    private readonly files: StoryFileRepository,
    private readonly reader: StoryFileReader,
    private readonly questions: KeyQuestionRepository,
    private readonly feed: StoryFileChangeFeed,
  ) {}

  changedSince(since: Date, limit: number): Promise<{ sourceId: string; changedAt: Date }[]> {
    return this.feed.changedSince(since, limit);
  }

  async get(sourceId: string, language: Language): Promise<StoryFileForSearch | null> {
    const file = await this.files.findById(sourceId);
    if (!file || !isPublic(file)) return null;
    const [snapshot] = await this.reader.snapshots([file]);
    if (!snapshot || !languageView(snapshot, language).listed) return null;
    const name = file.name(language);
    if (!name) return null;
    const suffix = language === "ar" ? "Ar" : "En";
    const questions = await this.questions.listForFile(file.props.id);
    const where = file.props[`where${suffix}`] ?? "";
    const description = file.props[`description${suffix}`] ?? "";
    const questionText = questions.flatMap((question) => [question.props[`question${suffix}`] ?? "", question.props[`answer${suffix}`] ?? ""]).filter(Boolean);
    const questionsUpdatedAt = questions.reduce((latest, question) => Math.max(latest, question.props.updatedAt.getTime()), 0);
    return {
      sourceId: file.props.id,
      language,
      title: name,
      summary: where || description,
      bodyText: [description, ...questionText].filter(Boolean).join("\n"),
      sectionId: null,
      articleType: null,
      tagNames: [],
      publishedAt: file.props.activatedAt ?? file.props.createdAt,
      path: `/${language}/files/${file.props.slug}`,
      imageMediaId: file.props.imageId,
      updatedAt: new Date(Math.max(file.props.updatedAt.getTime(), questionsUpdatedAt)),
    };
  }

  /** Files listed in the language, in id order (for re-indexing). */
  async listPublic(language: Language, afterSourceId: string | null, limit: number): Promise<{ sourceId: string; updatedAt: Date }[]> {
    const listed = await this.listed(language);
    return listed
      .filter((file) => !afterSourceId || file.props.id > afterSourceId)
      .sort((a, b) => a.props.id.localeCompare(b.props.id))
      .slice(0, limit)
      .map((file) => ({ sourceId: file.props.id, updatedAt: file.props.updatedAt }));
  }

  /** Active files listed in the language, most recently updated first: "Nothing found" suggestions (R-SEARCH-01). */
  async activeForSuggestions(language: Language, limit: number): Promise<{ name: string; path: string }[]> {
    const listed = await this.listed(language);
    return listed
      .filter((file) => file.props.status === "active")
      .sort((a, b) => b.props.updatedAt.getTime() - a.props.updatedAt.getTime())
      .slice(0, limit)
      .map((file) => ({ name: file.name(language) ?? "", path: `/${language}/files/${file.props.slug}` }));
  }

  private async listed(language: Language): Promise<StoryFile[]> {
    const files = (await this.files.listPublic()).filter(isPublic);
    const snapshots = await this.reader.snapshots(files);
    return snapshots.filter((snapshot) => languageView(snapshot, language).listed && snapshot.file.name(language)).map((snapshot) => snapshot.file);
  }
}
