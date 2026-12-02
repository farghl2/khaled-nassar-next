import type { PublishedArticleView } from "@/shared/contracts/public-articles.contract";
import type { ArticleType } from "@/shared/vocabulary/article-types";
import type { ArticleRepository, CorrectionRepository, RevisionRepository } from "../domain/article-repository";
import { mediaIdsInBody } from "../domain/body-blocks";
import { cutOnWord, type Language } from "../domain/working-copy";
import type { ArticleTaxonomy, MediaSummaries, StaffNames } from "./ports/article-ports";
import { toPublicImage } from "./public-images";

/**
 * The article page (spec 03 §4, F-R01): the published revision's text with the live shared fields,
 * section, tags, images, byline, corrections and the other language when it is published.
 * Null when the article isn't published in that language (the proxy has already answered 301/410).
 */
export class GetPublishedArticle {
  constructor(
    private readonly articles: ArticleRepository,
    private readonly revisions: RevisionRepository,
    private readonly corrections: CorrectionRepository,
    private readonly taxonomy: ArticleTaxonomy,
    private readonly media: MediaSummaries,
    private readonly staff: StaffNames,
  ) {}

  async execute(input: { slug: string; language: Language }): Promise<PublishedArticleView | null> {
    const article = await this.articles.findBySlug(input.slug);
    const translation = article?.findTranslation(input.language);
    if (!article || !translation?.isPublished || article.isArchived || !translation.props.publishedRevisionId) return null;
    const revision = await this.revisions.findById(translation.props.publishedRevisionId);
    const section = article.props.sectionId ? await this.taxonomy.findSection(article.props.sectionId) : null;
    if (!revision || !section) return null;
    const { snapshot } = revision;
    const { props } = article;

    const bodyIds = mediaIdsInBody(snapshot.body);
    const summaries = await this.media.summaries([...(props.featuredImageId ? [props.featuredImageId] : []), ...bodyIds]);
    const image = (id: string) => {
      const summary = summaries.get(id);
      return summary ? toPublicImage(summary, input.language) : null;
    };
    const { tags } = await this.taxonomy.resolveTags(props.tagIds);
    const names = await this.staff.names(props.authorIds);
    const other = article.otherTranslation(input.language);
    const name = (ar: string, en: string) => (input.language === "ar" ? ar : en);

    return {
      articleId: article.id,
      translationId: translation.props.id,
      slug: props.slug as string,
      language: input.language,
      type: props.type as ArticleType,
      title: snapshot.title,
      subheadline: snapshot.subheadline,
      whatHappened: snapshot.whatHappened,
      body: snapshot.body,
      sources: snapshot.sources,
      metaTitle: snapshot.metaTitle ?? snapshot.title,
      metaDescription: snapshot.metaDescription ?? cutOnWord(snapshot.subheadline ?? snapshot.whatHappened.join(" "), 160),
      featuredImage: props.featuredImageId ? image(props.featuredImageId) : null,
      images: Object.fromEntries(bodyIds.flatMap((id) => (image(id) ? [[id, image(id)!]] : []))),
      section: { id: section.id, slug: section.slug, name: name(section.nameAr, section.nameEn) },
      tags: tags.map((tag) => ({ id: tag.id, slug: tag.slug, kind: tag.kind, name: name(tag.nameAr, tag.nameEn), wikidataId: tag.wikidataId })),
      authors: props.authorIds.map((id) => ({ name: names.get(id) ?? "" })).filter((author) => author.name),
      publishedAt: (translation.props.firstPublishedAt as Date).toISOString(),
      updatedAt: translation.props.visibleUpdatedAt?.toISOString() ?? null,
      readingMinutes: translation.props.readingMinutes,
      corrections: (await this.corrections.listForTranslation(translation.props.id)).map((correction) => ({
        description: correction.description,
        correctedAt: correction.correctedAt.toISOString(),
      })),
      otherLanguage: other?.isPublished ? { language: other.props.language, slug: props.slug as string } : null,
      isSponsored: props.isSponsored,
      sponsorName: props.sponsorName,
    };
  }
}
