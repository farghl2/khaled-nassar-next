import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import type { TransactionRunner } from "@/server/platform/database/transaction-runner.port";
import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import type { StoryFileRepository } from "../domain/repositories";
import { MANAGE_FILES } from "./permissions";
import type { LinkedArticles, StoryFileMedia } from "./ports/story-file-ports";
import { loadFile } from "./story-file-support";

/**
 * Deletes a draft that was never public (spec 05 §3.1, §4): its article links (articles module), then the
 * file with its events and questions (foreign keys cascade), and its image usage. Needs `files` and `delete`.
 */
export class DeleteStoryFile {
  constructor(
    private readonly files: StoryFileRepository,
    private readonly articles: LinkedArticles,
    private readonly media: StoryFileMedia,
    private readonly audit: AuditLog,
    private readonly tx: TransactionRunner,
  ) {}

  async execute(actor: Actor, id: string): Promise<void> {
    requirePermission(actor, MANAGE_FILES);
    requirePermission(actor, "delete");
    await this.tx.run(async () => {
      const file = await loadFile(this.files, id);
      file.assertDeletable();
      await this.articles.removeAllLinks(id);
      await this.media.recordImage(id, []);
      await this.files.delete(id);
      await this.audit.record({ actorId: actor.id, action: "story_file_deleted", entityType: "story_file", entityId: id, details: { name: file.props.nameAr ?? file.props.nameEn } });
    });
  }
}
