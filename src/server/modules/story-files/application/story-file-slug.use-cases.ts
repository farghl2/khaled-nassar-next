import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { TransactionRunner } from "@/server/platform/database/transaction-runner.port";
import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import type { StoryFileRepository } from "../domain/repositories";
import { parseStoryFileSlug } from "../domain/story-file";
import { StoryFileSlugChangeNotConfirmedError } from "../domain/story-file-errors";
import type { AfterFileChange } from "./after-file-change";
import { MANAGE_FILES } from "./permissions";
import type { StoryFileRedirects } from "./ports/story-file-ports";
import type { StoryFileReader } from "./story-file-reader";
import { listedIn } from "./story-file-reader";
import { assertSlugFree, loadFile, slugProblem, suggestFreeSlug, type StoryFileEditor } from "./story-file-support";
import type { StoryFileEditorView } from "./story-file-views";

/**
 * Sets a file's slug (spec 05 §2.9). A file that was never public changes freely; a public one needs
 * `confirmRedirect`, and its old URLs in both languages redirect permanently to the new ones.
 */
export class ChangeStoryFileSlug {
  constructor(
    private readonly files: StoryFileRepository,
    private readonly redirects: StoryFileRedirects,
    private readonly reader: StoryFileReader,
    private readonly editor: StoryFileEditor,
    private readonly after: AfterFileChange,
    private readonly audit: AuditLog,
    private readonly tx: TransactionRunner,
    private readonly clock: ClockPort,
  ) {}

  async execute(actor: Actor, id: string, input: { slug: string; confirmRedirect?: boolean }): Promise<StoryFileEditorView> {
    requirePermission(actor, MANAGE_FILES);
    const { file, from } = await this.tx.run(async () => {
      const loaded = await loadFile(this.files, id);
      const slug = parseStoryFileSlug(input.slug);
      if (slug === loaded.props.slug) return { file: loaded, from: null };
      await assertSlugFree(this.files, this.redirects, slug, loaded);
      if (loaded.hasBeenPublic && !input.confirmRedirect) throw new StoryFileSlugChangeNotConfirmedError();
      const change = loaded.changeSlug(slug, this.clock.now());
      await this.files.save(loaded);
      if (loaded.hasBeenPublic && change.from) await this.redirects.add(change.from, change.to, actor.id);
      await this.audit.record({ actorId: actor.id, action: "story_file_slug_changed", entityType: "story_file", entityId: loaded.props.id, details: change });
      return { file: loaded, from: change.from };
    });
    if (from && file.hasBeenPublic) {
      await this.after.run(file, { previousSlug: from, notifySearchIn: listedIn(await this.reader.snapshot(file)) });
    }
    return this.editor.view(actor, file);
  }
}

export type StoryFileSlugCheck = { slug: string; available: boolean; reason?: "taken" | "reserved"; suggestion?: string };

/** The live check behind the slug field (spec 05 §4). `fileId` is the file being edited. */
export class CheckStoryFileSlug {
  constructor(
    private readonly files: StoryFileRepository,
    private readonly redirects: StoryFileRedirects,
  ) {}

  async execute(actor: Actor, input: { slug: string; fileId?: string }): Promise<StoryFileSlugCheck> {
    requirePermission(actor, MANAGE_FILES);
    const slug = parseStoryFileSlug(input.slug);
    const own = input.fileId ? ((await this.files.findById(input.fileId)) ?? undefined) : undefined;
    const problem = await slugProblem(this.files, this.redirects, slug, own);
    if (!problem) return { slug, available: true };
    return { slug, available: false, reason: problem, suggestion: await suggestFreeSlug(this.files, this.redirects, slug, own) };
  }
}
