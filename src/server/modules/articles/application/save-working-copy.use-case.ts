import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { TransactionRunner } from "@/server/platform/database/transaction-runner.port";
import type { Actor } from "@/server/platform/permissions/actor";
import type { SaveWorkingCopyResult } from "@/shared/contracts/articles.contract";
import { ArticleMediaNotUsableError } from "../domain/article-errors";
import type { ArticleRepository } from "../domain/article-repository";
import { mediaIdsInBody } from "../domain/body-blocks";
import type { Language, WorkingCopyPatch } from "../domain/working-copy";
import { assertCanEdit } from "./article-access";
import { saveResult, type ArticleEditorAssembler } from "./article-editor-view";
import type { MediaGateway } from "./ports/article-ports";

export type SaveWorkingCopyInput = { id: string; language: Language; baseVersion: number; lockToken: string; patch: WorkingCopyPatch };

/**
 * Autosave (spec 03 §3.3): changes the working copy only, never what readers see. Checks the edit lock
 * and the base version, validates the text, and records which media the body uses.
 */
export class SaveWorkingCopy {
  constructor(
    private readonly articles: ArticleRepository,
    private readonly media: MediaGateway,
    private readonly editor: ArticleEditorAssembler,
    private readonly tx: TransactionRunner,
    private readonly clock: ClockPort,
  ) {}

  async execute(actor: Actor, input: SaveWorkingCopyInput): Promise<SaveWorkingCopyResult> {
    const article = assertCanEdit(actor, await this.articles.findById(input.id));
    article.assertNotArchived();
    const translation = article.translation(input.language);
    translation.saveCopy({
      patch: input.patch,
      baseVersion: input.baseVersion,
      lockToken: input.lockToken,
      user: { id: actor.id, name: actor.name },
      now: this.clock.now(),
    });

    const mediaIds = mediaIdsInBody(translation.props.copy.body);
    if (input.patch.body !== undefined) {
      for (const [index, block] of translation.props.copy.body.entries()) {
        const ids = block.type === "image" ? [block.mediaId] : block.type === "gallery" ? block.mediaIds : [];
        for (const mediaId of ids) {
          const check = await this.media.check(mediaId, "image");
          // A file still processing may be placed; publishing waits for it (MEDIA_READY).
          if (!check.ok && check.reason !== "not_ready") throw new ArticleMediaNotUsableError(`body.${index}`, check.reason);
        }
      }
    }

    await this.tx.run(async () => {
      await this.articles.save(article);
      if (input.patch.body !== undefined) await this.media.recordUsage("article_translation", translation.props.id, "body", mediaIds);
    });
    return saveResult(translation, await this.editor.checks(article, translation));
  }
}
