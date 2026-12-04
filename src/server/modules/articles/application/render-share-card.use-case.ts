import type { ArticleRepository, RevisionRepository } from "../domain/article-repository";
import { leadLine } from "../domain/publish-rules";
import type { Language } from "../domain/working-copy";
import type { CardSize, ShareCardRenderer, StaffNames } from "./ports/article-ports";

/**
 * A share card of the published version (A-ART-08): the card line, else the first "What happened"
 * point, else the headline; the journalist's name and the site's address. Story file name: spec 05.
 * Public, because it is also the Open Graph image. Null when the article isn't published.
 */
export class RenderShareCard {
  constructor(
    private readonly articles: ArticleRepository,
    private readonly revisions: RevisionRepository,
    private readonly staff: StaffNames,
    private readonly renderer: ShareCardRenderer,
    private readonly siteUrl: string,
  ) {}

  async execute(input: { slug: string; language: Language; size: CardSize }): Promise<{ png: Buffer; revisionId: string } | null> {
    const article = await this.articles.findBySlug(input.slug);
    const translation = article?.findTranslation(input.language);
    if (!article || article.isArchived || !translation?.isPublished || !translation.props.publishedRevisionId) return null;
    const revision = await this.revisions.findById(translation.props.publishedRevisionId);
    if (!revision) return null;
    const names = await this.staff.names(article.props.authorIds);
    const png = await this.renderer.render({
      size: input.size,
      language: input.language,
      line: leadLine(revision.snapshot, translation.props.cardLine),
      kicker: null,
      byline: article.props.authorIds.map((id) => names.get(id)).filter(Boolean).join("، "),
      link: new URL(this.siteUrl).host,
    });
    return { png, revisionId: revision.id };
  }
}
