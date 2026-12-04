import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { Actor } from "@/server/platform/permissions/actor";
import type { ArticleEditorView } from "@/shared/contracts/articles.contract";
import type { ArticleRepository } from "../domain/article-repository";
import type { Language } from "../domain/working-copy";
import { assertCanEdit } from "./article-access";
import type { ArticleEditorAssembler } from "./article-editor-view";

/** Clears "Original updated since translation" when the translator checked it (A-ART-02, §3.4). */
export class MarkTranslationUpToDate {
  constructor(
    private readonly articles: ArticleRepository,
    private readonly editor: ArticleEditorAssembler,
    private readonly clock: ClockPort,
  ) {}

  async execute(actor: Actor, input: { id: string; language: Language }): Promise<ArticleEditorView> {
    const article = assertCanEdit(actor, await this.articles.findById(input.id));
    article.translation(input.language).markUpToDate(this.clock.now());
    await this.articles.save(article);
    return this.editor.view(article, actor);
  }
}
