import { requireAnyPermission, type Actor } from "@/server/platform/permissions/actor";
import { ArticleStatusConflictError } from "../domain/article-errors";
import type { ArticleRepository, RevisionRepository } from "../domain/article-repository";
import type { Language } from "../domain/working-copy";
import { assertCanSee } from "./article-access";

/**
 * Ready text for the WhatsApp channel (A-ART-09): headline, "What happened" points, link with UTM
 * (utm_source=whatsapp&utm_medium=channel&utm_campaign=<slug>). The template moves to site settings (spec 08).
 */
export class GetShareText {
  constructor(
    private readonly articles: ArticleRepository,
    private readonly revisions: RevisionRepository,
    private readonly siteUrl: string,
  ) {}

  async execute(actor: Actor, input: { id: string; language: Language }): Promise<{ text: string; link: string; articleUrl: string; cards: { landscape: string; portrait: string } }> {
    requireAnyPermission(actor, ["shareCards", "publish"]);
    const article = assertCanSee(actor, await this.articles.findById(input.id));
    const translation = article.translation(input.language);
    if (!translation.isPublished || !translation.props.publishedRevisionId || !article.props.slug) throw new ArticleStatusConflictError("share", translation.status);
    const revision = await this.revisions.findById(translation.props.publishedRevisionId);
    const snapshot = revision!.snapshot;
    const articleUrl = new URL(`/${input.language}/articles/${article.props.slug}`, this.siteUrl);
    const link = new URL(articleUrl);
    link.search = new URLSearchParams({ utm_source: "whatsapp", utm_medium: "channel", utm_campaign: article.props.slug }).toString();
    const points = snapshot.whatHappened.map((point) => `• ${point}`).join("\n");
    const card = (size: string) => new URL(`/${input.language}/articles/${article.props.slug}/card/${size}?v=${revision!.id}`, this.siteUrl).toString();
    return {
      text: [`*${snapshot.title}*`, points, link.toString()].filter(Boolean).join("\n\n"),
      link: link.toString(),
      articleUrl: articleUrl.toString(),
      cards: { landscape: card("landscape"), portrait: card("portrait") },
    };
  }
}
