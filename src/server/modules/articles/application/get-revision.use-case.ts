import type { Actor } from "@/server/platform/permissions/actor";
import { ArticleNotFoundError } from "../domain/article-errors";
import type { ArticleRepository, RevisionRepository } from "../domain/article-repository";
import type { ArticleRevision } from "../domain/article-revision";
import type { Language } from "../domain/working-copy";
import { assertCanSee } from "./article-access";

/** One version with its snapshot and checklist answers; the browser compares two of them (A-ART-05). */
export class GetRevision {
  constructor(
    private readonly articles: ArticleRepository,
    private readonly revisions: RevisionRepository,
  ) {}

  async execute(actor: Actor, input: { id: string; language: Language; revisionId: string }): Promise<ArticleRevision> {
    const article = assertCanSee(actor, await this.articles.findById(input.id));
    const revision = await this.revisions.findById(input.revisionId);
    if (!revision || revision.translationId !== article.translation(input.language).props.id) throw new ArticleNotFoundError();
    return revision;
  }
}
