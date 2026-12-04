import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { TransactionRunner } from "@/server/platform/database/transaction-runner.port";
import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import type { StoryFileRepository } from "../domain/repositories";
import { activeFilesWarnings, type StoryFile } from "../domain/story-file";
import type { AfterFileChange } from "./after-file-change";
import { MANAGE_FILES } from "./permissions";
import { listedIn, type StoryFileReader } from "./story-file-reader";
import { loadFile, type StoryFileEditor } from "./story-file-support";
import type { StoryFileEditorView } from "./story-file-views";

type Transition = "makePublic" | "close" | "reopen";

const AUDIT_ACTION: Record<Transition, string> = {
  makePublic: "story_file_made_public",
  close: "story_file_closed",
  reopen: "story_file_reopened",
};

/** Make public, close and reopen share their steps (spec 05 §3.1, §4). */
abstract class ChangeStoryFileStatus {
  protected abstract readonly transition: Transition;

  constructor(
    private readonly files: StoryFileRepository,
    private readonly reader: StoryFileReader,
    private readonly editor: StoryFileEditor,
    private readonly after: AfterFileChange,
    private readonly audit: AuditLog,
    private readonly tx: TransactionRunner,
    private readonly clock: ClockPort,
  ) {}

  async execute(actor: Actor, id: string): Promise<StoryFileEditorView> {
    requirePermission(actor, MANAGE_FILES);
    const file: StoryFile = await this.tx.run(async () => {
      const loaded = await loadFile(this.files, id);
      loaded[this.transition](this.clock.now());
      await this.files.save(loaded);
      await this.audit.record({ actorId: actor.id, action: AUDIT_ACTION[this.transition], entityType: "story_file", entityId: loaded.props.id });
      return loaded;
    });
    const warnings = this.transition === "close" ? [] : activeFilesWarnings(await this.files.countActive());
    await this.after.run(file, { notifySearchIn: listedIn(await this.reader.snapshot(file)) });
    return this.editor.view(actor, file, warnings);
  }
}

/** draft → active; 422 STORY_FILE_NOT_READY lists what is missing. */
export class MakeStoryFilePublic extends ChangeStoryFileStatus {
  protected readonly transition = "makePublic";
}

export class CloseStoryFile extends ChangeStoryFileStatus {
  protected readonly transition = "close";
}

export class ReopenStoryFile extends ChangeStoryFileStatus {
  protected readonly transition = "reopen";
}

/** "Try again" after a failed refresh (spec 05 §7, F-S03). */
export class RetryStoryFileRefresh {
  constructor(
    private readonly files: StoryFileRepository,
    private readonly editor: StoryFileEditor,
    private readonly after: AfterFileChange,
  ) {}

  async execute(actor: Actor, id: string): Promise<StoryFileEditorView> {
    requirePermission(actor, MANAGE_FILES);
    const file = await loadFile(this.files, id);
    await this.after.run(file);
    return this.editor.view(actor, file);
  }
}
