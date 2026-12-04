import { requireAnyPermission, requirePermission, type Actor } from "@/server/platform/permissions/actor";
import type { StoryFileRepository } from "../domain/repositories";
import type { StoryFileStatus } from "../domain/story-file";
import { MANAGE_FILES, PICK_FILES } from "./permissions";
import type { StoryFileMedia } from "./ports/story-file-ports";
import type { StoryFileReader } from "./story-file-reader";
import { type StoryFileListItem, type StoryFileOption, toListItem, toOption } from "./story-file-views";

export type ListStoryFilesQuery = { status?: StoryFileStatus; q?: string; page: number; pageSize: number };

/** The dashboard list (spec 05 §4): active, draft, closed, then last updated. */
export class ListStoryFilesForDashboard {
  constructor(
    private readonly files: StoryFileRepository,
    private readonly reader: StoryFileReader,
    private readonly media: StoryFileMedia,
  ) {}

  async execute(
    actor: Actor,
    query: ListStoryFilesQuery,
  ): Promise<{ items: StoryFileListItem[]; meta: { page: number; pageSize: number; total: number; activeCount: number } }> {
    requirePermission(actor, MANAGE_FILES);
    const pageSize = Math.min(Math.max(query.pageSize, 1), 50);
    const page = Math.max(query.page, 1);
    const { items, total } = await this.files.list({ status: query.status, text: query.q?.trim() || undefined, page, pageSize });
    const snapshots = await this.reader.snapshots(items);
    const imageIds = items.flatMap((file) => (file.props.imageId ? [file.props.imageId] : []));
    const images = imageIds.length > 0 ? await this.media.summaries(imageIds) : new Map();
    return {
      items: snapshots.map((snapshot) => toListItem(snapshot, images)),
      meta: { page, pageSize, total, activeCount: await this.files.countActive() },
    };
  }
}

/**
 * The editor's picker (spec 05 §4): drafts and active files matching the text. Closed files only when
 * asked for by id, so an article already linked to a closed file still shows its name.
 */
export class ListStoryFileOptions {
  constructor(private readonly files: StoryFileRepository) {}

  async execute(actor: Actor, query: { q?: string; ids?: readonly string[] }): Promise<StoryFileOption[]> {
    requireAnyPermission(actor, PICK_FILES);
    if (query.ids && query.ids.length > 0) return (await this.files.findByIds(query.ids)).map(toOption);
    const { items } = await this.files.list({ text: query.q?.trim() || undefined, page: 1, pageSize: 50 });
    return items.filter((file) => file.props.status !== "closed").map(toOption);
  }
}
