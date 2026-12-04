import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { TransactionRunner } from "@/server/platform/database/transaction-runner.port";
import type { IdGenerator } from "@/server/platform/ids/id-generator.port";
import type { Actor } from "@/server/platform/permissions/actor";
import type { RevisionSummary } from "@/shared/contracts/articles.contract";
import type { ArticleRepository, RevisionRepository } from "../domain/article-repository";
import type { Language } from "../domain/working-copy";
import { assertCanEdit } from "./article-access";
import { revisionOf } from "./revision-snapshot";

/** The "Save" button (spec 03 §2.2): a `draft` version of the working copy, one readers never saw. */
export class SaveVersion {
  constructor(
    private readonly articles: ArticleRepository,
    private readonly revisions: RevisionRepository,
    private readonly audit: AuditLog,
    private readonly tx: TransactionRunner,
    private readonly ids: IdGenerator,
    private readonly clock: ClockPort,
  ) {}

  async execute(actor: Actor, input: { id: string; language: Language; note?: string }): Promise<RevisionSummary> {
    const article = assertCanEdit(actor, await this.articles.findById(input.id));
    article.assertNotArchived();
    const translation = article.translation(input.language);
    const now = this.clock.now();
    const revision = await this.tx.run(async () => {
      const saved = await this.revisions.add(
        revisionOf({ id: this.ids.newId(), article, translation, kind: "draft", createdBy: actor.id, now, note: input.note }),
      );
      await this.audit.record({ actorId: actor.id, action: "article_version_saved", entityType: "article_translation", entityId: translation.props.id, revisionId: saved.id });
      return saved;
    });
    return { id: revision.id, version: revision.version, kind: revision.kind, note: revision.note, createdAt: revision.createdAt.toISOString() };
  }
}
