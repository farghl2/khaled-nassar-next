import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { TransactionRunner } from "@/server/platform/database/transaction-runner.port";
import type { IdGenerator } from "@/server/platform/ids/id-generator.port";
import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import type { StoryFileRepository } from "../domain/repositories";
import { activeFilesWarnings, StoryFile, type StoryFileText } from "../domain/story-file";
import { MANAGE_FILES } from "./permissions";
import type { StoryFileMedia, StoryFileRedirects } from "./ports/story-file-ports";
import { assertSlugFree, checkImage, type StoryFileEditor } from "./story-file-support";
import type { StoryFileEditorView } from "./story-file-views";

export type CreateStoryFileInput = StoryFileText & { slug?: string | null; imageId?: string | null };

/** Saves a new story file as a draft (A-FILE-01, spec 05 §4). */
export class CreateStoryFile {
  constructor(
    private readonly files: StoryFileRepository,
    private readonly redirects: StoryFileRedirects,
    private readonly media: StoryFileMedia,
    private readonly editor: StoryFileEditor,
    private readonly audit: AuditLog,
    private readonly tx: TransactionRunner,
    private readonly clock: ClockPort,
    private readonly ids: IdGenerator,
  ) {}

  async execute(actor: Actor, input: CreateStoryFileInput): Promise<StoryFileEditorView> {
    requirePermission(actor, MANAGE_FILES);
    const { file, warnings } = await this.tx.run(async () => {
      const created = StoryFile.create({ ...input, id: this.ids.newId(), createdBy: actor.id, now: this.clock.now() });
      if (created.props.slug) await assertSlugFree(this.files, this.redirects, created.props.slug);
      const imageWarnings = await checkImage(this.media, created.props.imageId);
      await this.files.save(created);
      if (created.props.imageId) await this.media.recordImage(created.props.id, [created.props.imageId]);
      await this.audit.record({ actorId: actor.id, action: "story_file_created", entityType: "story_file", entityId: created.props.id, details: { slug: created.props.slug } });
      return { file: created, warnings: [...imageWarnings, ...activeFilesWarnings(await this.files.countActive())] };
    });
    return this.editor.view(actor, file, warnings);
  }
}
