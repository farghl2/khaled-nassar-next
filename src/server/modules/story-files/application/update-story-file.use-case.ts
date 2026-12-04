import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { TransactionRunner } from "@/server/platform/database/transaction-runner.port";
import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import type { StoryFileRepository } from "../domain/repositories";
import type { StoryFileChanges } from "../domain/story-file";
import type { AfterFileChange } from "./after-file-change";
import { MANAGE_FILES } from "./permissions";
import type { StoryFileMedia } from "./ports/story-file-ports";
import { checkImage, loadFile, type StoryFileEditor } from "./story-file-support";
import type { StoryFileEditorView } from "./story-file-views";

/** Edits a file's text and image (spec 05 §4). A public file's pages are refreshed after the save. */
export class UpdateStoryFile {
  constructor(
    private readonly files: StoryFileRepository,
    private readonly media: StoryFileMedia,
    private readonly editor: StoryFileEditor,
    private readonly after: AfterFileChange,
    private readonly audit: AuditLog,
    private readonly tx: TransactionRunner,
    private readonly clock: ClockPort,
  ) {}

  async execute(actor: Actor, id: string, changes: StoryFileChanges): Promise<StoryFileEditorView> {
    requirePermission(actor, MANAGE_FILES);
    const { file, warnings } = await this.tx.run(async () => {
      const loaded = await loadFile(this.files, id);
      const imageChanged = changes.imageId !== undefined && changes.imageId !== loaded.props.imageId;
      const imageWarnings = imageChanged ? await checkImage(this.media, changes.imageId) : [];
      const { whereChanged } = loaded.update(changes, this.clock.now());
      await this.files.save(loaded);
      if (imageChanged) await this.media.recordImage(loaded.props.id, loaded.props.imageId ? [loaded.props.imageId] : []);
      await this.audit.record({
        actorId: actor.id,
        action: "story_file_updated",
        entityType: "story_file",
        entityId: loaded.props.id,
        details: { fields: Object.keys(changes), whereChanged },
      });
      return { file: loaded, warnings: imageWarnings };
    });
    if (file.props.status !== "draft") await this.after.run(file);
    return this.editor.view(actor, file, warnings);
  }
}
