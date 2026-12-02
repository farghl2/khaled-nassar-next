import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { TransactionRunner } from "@/server/platform/database/transaction-runner.port";
import type { IdGenerator } from "@/server/platform/ids/id-generator.port";
import type { Actor } from "@/server/platform/permissions/actor";
import type { ArticleEditorView } from "@/shared/contracts/articles.contract";
import { ArticleNotFoundError } from "../domain/article-errors";
import type { ArticleRepository, RevisionRepository } from "../domain/article-repository";
import type { Language } from "../domain/working-copy";
import { assertCanEdit } from "./article-access";
import type { ArticleEditorAssembler } from "./article-editor-view";
import { revisionOf } from "./revision-snapshot";

/**
 * Restore a version (spec 03 §3.3, F-J06): the current working copy is saved as a `draft` version
 * first, then the old text comes back into the working copy. On a live article it goes public only
 * through "Publish changes" with a change kind.
 */
export class RestoreRevision {
  constructor(
    private readonly articles: ArticleRepository,
    private readonly revisions: RevisionRepository,
    private readonly editor: ArticleEditorAssembler,
    private readonly audit: AuditLog,
    private readonly tx: TransactionRunner,
    private readonly ids: IdGenerator,
    private readonly clock: ClockPort,
  ) {}

  async execute(actor: Actor, input: { id: string; language: Language; revisionId: string }): Promise<ArticleEditorView> {
    const article = assertCanEdit(actor, await this.articles.findById(input.id));
    article.assertNotArchived();
    const translation = article.translation(input.language);
    const revision = await this.revisions.findById(input.revisionId);
    if (!revision || revision.translationId !== translation.props.id) throw new ArticleNotFoundError();

    const now = this.clock.now();
    await this.tx.run(async () => {
      await this.revisions.add(revisionOf({ id: this.ids.newId(), article, translation, kind: "draft", createdBy: actor.id, now, note: "before restore" }));
      const { title, subheadline, whatHappened, body, sources, metaTitle, metaDescription } = revision.snapshot;
      translation.restoreCopy({ title, subheadline, whatHappened, body, sources, metaTitle, metaDescription }, now);
      await this.articles.save(article);
      await this.audit.record({
        actorId: actor.id,
        action: "article_revision_restored",
        entityType: "article_translation",
        entityId: translation.props.id,
        revisionId: revision.id,
        details: { version: revision.version },
      });
    });
    return this.editor.view(article, actor);
  }
}
