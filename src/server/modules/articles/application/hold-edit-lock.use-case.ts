import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { Actor } from "@/server/platform/permissions/actor";
import type { ArticleRepository } from "../domain/article-repository";
import type { Language } from "../domain/working-copy";
import { assertCanEdit } from "./article-access";

/**
 * Holds or releases the edit lock of one tab (spec 03 §4, F-J02 "Opened elsewhere"). The editor renews it
 * every 30 seconds; it lasts 2 minutes, so a closed tab frees the article soon after.
 */
export class HoldEditLock {
  constructor(
    private readonly articles: ArticleRepository,
    private readonly clock: ClockPort,
  ) {}

  async execute(actor: Actor, input: { id: string; language: Language; lockToken: string }): Promise<{ lockedUntil: string }> {
    const article = assertCanEdit(actor, await this.articles.findById(input.id));
    article.assertNotArchived();
    const translation = article.translation(input.language);
    translation.holdLock({ userId: actor.id, userName: actor.name, token: input.lockToken }, this.clock.now());
    await this.articles.saveLock(translation.props.id, translation.props.lock);
    return { lockedUntil: (translation.props.lock?.until ?? this.clock.now()).toISOString() };
  }
}
