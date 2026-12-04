import type { Actor } from "@/server/platform/permissions/actor";
import type { ArticleEditorView } from "@/shared/contracts/articles.contract";
import type { ArticleRepository } from "../domain/article-repository";
import { assertCanSee } from "./article-access";
import type { ArticleEditorAssembler } from "./article-editor-view";

/** The editor view of one article: both languages, requirements, readiness and lock state (spec 03 §4). */
export class GetArticleForEditing {
  constructor(
    private readonly articles: ArticleRepository,
    private readonly editor: ArticleEditorAssembler,
  ) {}

  async execute(actor: Actor, id: string): Promise<ArticleEditorView> {
    const article = assertCanSee(actor, await this.articles.findById(id));
    return this.editor.view(article, actor);
  }
}
