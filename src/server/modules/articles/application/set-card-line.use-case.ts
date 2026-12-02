import type { ClockPort } from "@/server/platform/clock/clock.port";
import { PermissionDeniedError } from "@/server/platform/errors/application-errors";
import { can, type Actor } from "@/server/platform/permissions/actor";
import type { ArticleRepository } from "../domain/article-repository";
import type { Language } from "../domain/working-copy";
import type { AfterPublicChange } from "./after-public-change";
import { assertCanSee, canEdit } from "./article-access";

/** "A line I write myself" on the share card (A-ART-08). Empty = the first point, else the headline. */
export class SetCardLine {
  constructor(
    private readonly articles: ArticleRepository,
    private readonly after: AfterPublicChange,
    private readonly clock: ClockPort,
  ) {}

  async execute(actor: Actor, input: { id: string; language: Language; line: string | null }): Promise<{ cardLine: string | null }> {
    const article = assertCanSee(actor, await this.articles.findById(input.id));
    if (!can(actor, "shareCards") && !canEdit(actor, article)) throw new PermissionDeniedError("shareCards");
    const translation = article.translation(input.language);
    translation.setCardLine(input.line, this.clock.now());
    await this.articles.save(article);
    if (translation.isPublished) await this.after.run(article.id, [input.language], [`article:${article.id}`]);
    return { cardLine: translation.props.cardLine };
  }
}
