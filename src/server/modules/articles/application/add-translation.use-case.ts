import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { TransactionRunner } from "@/server/platform/database/transaction-runner.port";
import type { IdGenerator } from "@/server/platform/ids/id-generator.port";
import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import type { ArticleEditorView } from "@/shared/contracts/articles.contract";
import type { ArticleRepository } from "../domain/article-repository";
import type { Language } from "../domain/working-copy";
import { assertCanEdit } from "./article-access";
import type { ArticleEditorAssembler } from "./article-editor-view";

/**
 * "Add English version" / "Add Arabic version" (A-ART-02, F-J05): a linked draft with empty text.
 * Section, type, tags, image and slug are shared by both languages (spec 03 §2.4).
 */
export class AddTranslation {
  constructor(
    private readonly articles: ArticleRepository,
    private readonly editor: ArticleEditorAssembler,
    private readonly audit: AuditLog,
    private readonly tx: TransactionRunner,
    private readonly ids: IdGenerator,
    private readonly clock: ClockPort,
  ) {}

  async execute(actor: Actor, input: { id: string; language: Language }): Promise<ArticleEditorView> {
    requirePermission(actor, "translate");
    const article = assertCanEdit(actor, await this.articles.findById(input.id));
    const translation = article.addTranslation({ id: this.ids.newId(), language: input.language, createdBy: actor.id, now: this.clock.now() });
    await this.tx.run(async () => {
      await this.articles.save(article);
      await this.audit.record({ actorId: actor.id, action: "article_translation_added", entityType: "article_translation", entityId: translation.props.id, details: { language: input.language } });
    });
    return this.editor.view(article, actor);
  }
}
