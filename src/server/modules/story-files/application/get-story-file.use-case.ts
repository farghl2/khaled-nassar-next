import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import type { StoryFileRepository } from "../domain/repositories";
import { MANAGE_FILES } from "./permissions";
import { loadFile, type StoryFileEditor } from "./story-file-support";
import type { StoryFileEditorView } from "./story-file-views";

/** One file with its timeline, questions, articles and readiness (spec 05 §4). */
export class GetStoryFileForEditing {
  constructor(
    private readonly files: StoryFileRepository,
    private readonly editor: StoryFileEditor,
  ) {}

  async execute(actor: Actor, id: string): Promise<StoryFileEditorView> {
    requirePermission(actor, MANAGE_FILES);
    return this.editor.view(actor, await loadFile(this.files, id));
  }
}
