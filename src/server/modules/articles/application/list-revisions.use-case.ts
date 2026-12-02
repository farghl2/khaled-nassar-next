import type { Actor } from "@/server/platform/permissions/actor";
import type { ArticleRepository, RevisionRepository } from "../domain/article-repository";
import type { ArticleRevision } from "../domain/article-revision";
import type { Language } from "../domain/working-copy";
import { assertCanSee } from "./article-access";

/** Versions of one language, newest first (A-ART-05), with who saved each and why. */
export class ListRevisions {
  constructor(
    private readonly articles: ArticleRepository,
    private readonly revisions: RevisionRepository,
  ) {}

  async execute(actor: Actor, input: { id: string; language: Language }): Promise<ArticleRevision[]> {
    const article = assertCanSee(actor, await this.articles.findById(input.id));
    return this.revisions.listForTranslation(article.translation(input.language).props.id);
  }
}
