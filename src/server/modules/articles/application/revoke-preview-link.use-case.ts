import type { Actor } from "@/server/platform/permissions/actor";
import { ArticleNotFoundError } from "../domain/article-errors";
import type { ArticleRepository, PreviewLinkRepository } from "../domain/article-repository";
import type { Language } from "../domain/working-copy";
import { assertCanEdit } from "./article-access";

/** Stops a preview link before its 24 hours are up. */
export class RevokePreviewLink {
  constructor(
    private readonly articles: ArticleRepository,
    private readonly links: PreviewLinkRepository,
  ) {}

  async execute(actor: Actor, input: { id: string; language: Language; linkId: string }): Promise<void> {
    const article = assertCanEdit(actor, await this.articles.findById(input.id));
    if (!(await this.links.delete(input.linkId, article.translation(input.language).props.id))) throw new ArticleNotFoundError();
  }
}
