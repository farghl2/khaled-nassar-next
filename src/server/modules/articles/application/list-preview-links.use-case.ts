import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { Actor } from "@/server/platform/permissions/actor";
import type { ArticleRepository, PreviewLinkRepository } from "../domain/article-repository";
import type { Language } from "../domain/working-copy";
import { assertCanEdit } from "./article-access";

/** Active preview links of one language (their tokens are never shown again). */
export class ListPreviewLinks {
  constructor(
    private readonly articles: ArticleRepository,
    private readonly links: PreviewLinkRepository,
    private readonly clock: ClockPort,
  ) {}

  async execute(actor: Actor, input: { id: string; language: Language }): Promise<{ id: string; expiresAt: string; createdAt: string }[]> {
    const article = assertCanEdit(actor, await this.articles.findById(input.id));
    const links = await this.links.listActive(article.translation(input.language).props.id, this.clock.now());
    return links.map((link) => ({ id: link.id, expiresAt: link.expiresAt.toISOString(), createdAt: link.createdAt.toISOString() }));
  }
}
