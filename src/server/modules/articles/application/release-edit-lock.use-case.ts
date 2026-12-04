import type { Actor } from "@/server/platform/permissions/actor";
import type { ArticleRepository } from "../domain/article-repository";
import type { Language } from "../domain/working-copy";
import { assertCanEdit } from "./article-access";

/** Releases this tab's edit lock when the editor closes (spec 03 §4). Another tab's lock is left alone. */
export class ReleaseEditLock {
  constructor(private readonly articles: ArticleRepository) {}

  async execute(actor: Actor, input: { id: string; language: Language; lockToken: string }): Promise<void> {
    const article = assertCanEdit(actor, await this.articles.findById(input.id));
    const translation = article.translation(input.language);
    translation.releaseLock(input.lockToken);
    await this.articles.saveLock(translation.props.id, translation.props.lock);
  }
}
