import { InvalidInputError } from "@/server/platform/errors/application-errors";
import { can, type Actor } from "@/server/platform/permissions/actor";
import type { KeyQuestionRepository, StoryFileRepository } from "../domain/repositories";
import type { StoryFile } from "../domain/story-file";
import { StoryFileNotFoundError, StoryFileSlugReservedError, StoryFileSlugTakenError } from "../domain/story-file-errors";
import type { StoryFileMedia, StoryFileRedirects } from "./ports/story-file-ports";
import { StoryFileReader } from "./story-file-reader";
import { type StoryFileEditorView, toEditorView } from "./story-file-views";

/** Shared steps of the story-file use cases. */

export async function loadFile(files: StoryFileRepository, id: string): Promise<StoryFile> {
  const file = await files.findById(id);
  if (!file) throw new StoryFileNotFoundError();
  return file;
}

const MEDIA_CODES = { not_found: "MEDIA_NOT_FOUND", not_ready: "MEDIA_NOT_READY", wrong_kind: "MEDIA_TYPE_NOT_ALLOWED" } as const;

/** The image must be a ready image (spec 05 §3.1). Returns its warnings (e.g. narrower than 1200 px). */
export async function checkImage(media: StoryFileMedia, imageId: string | null | undefined): Promise<string[]> {
  if (!imageId) return [];
  const check = await media.checkImage(imageId);
  if (!check.ok) throw new InvalidInputError(MEDIA_CODES[check.reason], "Choose a ready image from the library", { imageId: [check.reason] });
  return check.warnings;
}

export type SlugProblem = "taken" | "reserved" | null;

/** Taken by another file, or reserved by a redirect that doesn't point at this file (§3.2, §2.9). */
export async function slugProblem(files: StoryFileRepository, redirects: StoryFileRedirects, slug: string, own?: StoryFile): Promise<SlugProblem> {
  if (await files.slugExists(slug, own?.props.id)) return "taken";
  if (await redirects.isReserved(slug, own?.props.slug ?? undefined)) return "reserved";
  return null;
}

/** The first free `slug-2`, `slug-3` … */
export async function suggestFreeSlug(files: StoryFileRepository, redirects: StoryFileRedirects, slug: string, own?: StoryFile): Promise<string> {
  for (let n = 2; n < 100; n += 1) {
    const candidate = `${slug.slice(0, 76)}-${n}`;
    if ((await slugProblem(files, redirects, candidate, own)) === null) return candidate;
  }
  return `${slug.slice(0, 70)}-${Date.now() % 100000}`;
}

export async function assertSlugFree(files: StoryFileRepository, redirects: StoryFileRedirects, slug: string, own?: StoryFile): Promise<void> {
  const problem = await slugProblem(files, redirects, slug, own);
  if (problem === "taken") throw new StoryFileSlugTakenError(await suggestFreeSlug(files, redirects, slug, own));
  if (problem === "reserved") throw new StoryFileSlugReservedError();
}

/** Builds the dashboard's editor view of a file. */
export class StoryFileEditor {
  constructor(
    private readonly reader: StoryFileReader,
    private readonly questions: KeyQuestionRepository,
    private readonly media: StoryFileMedia,
  ) {}

  async view(actor: Actor, file: StoryFile, warnings: readonly string[] = []): Promise<StoryFileEditorView> {
    const questions = await this.questions.listForFile(file.props.id);
    const snapshot = await this.reader.snapshot(
      file,
      questions.map((question) => question.props.supportingArticleId),
    );
    const images = file.props.imageId ? await this.media.summaries([file.props.imageId]) : new Map();
    const image = file.props.imageId ? (images.get(file.props.imageId) ?? null) : null;
    return toEditorView(snapshot, questions, image, warnings, can(actor, "delete"));
  }
}
