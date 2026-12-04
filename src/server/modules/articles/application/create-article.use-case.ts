import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { TransactionRunner } from "@/server/platform/database/transaction-runner.port";
import type { IdGenerator } from "@/server/platform/ids/id-generator.port";
import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import type { ArticleEditorView } from "@/shared/contracts/articles.contract";
import type { ArticleType } from "@/shared/vocabulary/article-types";
import { Article } from "../domain/article";
import { ArticleSectionNotFoundError } from "../domain/article-errors";
import type { ArticleRepository } from "../domain/article-repository";
import type { Language } from "../domain/working-copy";
import type { ArticleEditorAssembler } from "./article-editor-view";
import type { ArticleTaxonomy } from "./ports/article-ports";

/** A new article: one draft in the chosen language, written by its creator (spec 03 §4, F-J02). */
export class CreateArticle {
  constructor(
    private readonly articles: ArticleRepository,
    private readonly taxonomy: ArticleTaxonomy,
    private readonly editor: ArticleEditorAssembler,
    private readonly audit: AuditLog,
    private readonly tx: TransactionRunner,
    private readonly ids: IdGenerator,
    private readonly clock: ClockPort,
  ) {}

  async execute(actor: Actor, input: { language: Language; type?: ArticleType; sectionId?: string }): Promise<ArticleEditorView> {
    requirePermission(actor, "draft");
    if (input.type === "breaking") requirePermission(actor, "breaking");
    if (input.sectionId && !(await this.taxonomy.findSection(input.sectionId))) throw new ArticleSectionNotFoundError();

    const article = Article.create({
      id: this.ids.newId(),
      translationId: this.ids.newId(),
      language: input.language,
      type: input.type ?? null,
      sectionId: input.sectionId ?? null,
      createdBy: actor.id,
      now: this.clock.now(),
    });
    await this.tx.run(async () => {
      await this.articles.save(article);
      await this.audit.record({ actorId: actor.id, action: "article_created", entityType: "article", entityId: article.id, details: { language: input.language } });
    });
    return this.editor.view(article, actor);
  }
}
