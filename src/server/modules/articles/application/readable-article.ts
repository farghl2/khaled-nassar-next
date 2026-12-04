import type { PublishedArticleView } from "@/shared/contracts/public-articles.contract";
import type { ArticleType } from "@/shared/vocabulary/article-types";
import type { Article } from "../domain/article";
import type { CorrectionRepository } from "../domain/article-repository";
import type { RevisionSnapshot } from "../domain/article-revision";
import type { ArticleTranslation } from "../domain/article-translation";
import { mediaIdsInBody } from "../domain/body-blocks";
import { cutOnWord, type Language } from "../domain/working-copy";
import type { ArticleTaxonomy, MediaSummaries, StaffNames } from "./ports/article-ports";
import { toPublicImage } from "./public-images";

/**
 * Builds what the article page shows from a text snapshot and the live shared fields (spec 03 §4):
 * section, tags, images, byline, corrections, the other language. Used for the published page and
 * for the secret preview of the working copy.
 */
export class ReadableArticle {
  constructor(
    private readonly corrections: CorrectionRepository,
    private readonly taxonomy: ArticleTaxonomy,
    private readonly media: MediaSummaries,
    private readonly staff: StaffNames,
  ) {}

  async build(article: Article, translation: ArticleTranslation, snapshot: RevisionSnapshot, options: { preview?: boolean } = {}): Promise<PublishedArticleView | null> {
    const { props } = article;
    const language: Language = translation.props.language;
    const section = props.sectionId ? await this.taxonomy.findSection(props.sectionId) : null;
    if (!section || !props.type) return null;

    const bodyIds = mediaIdsInBody(snapshot.body);
    const summaries = await this.media.summaries([...(props.featuredImageId ? [props.featuredImageId] : []), ...bodyIds]);
    const image = (id: string) => {
      const summary = summaries.get(id);
      return summary ? toPublicImage(summary, language) : null;
    };
    const { tags } = await this.taxonomy.resolveTags(props.tagIds);
    const names = await this.staff.names(props.authorIds);
    const other = article.otherTranslation(language);
    const name = (ar: string, en: string) => (language === "ar" ? ar : en);
    const publishedAt = translation.props.firstPublishedAt ?? (options.preview ? translation.props.updatedAt : null);
    if (!publishedAt) return null;

    return {
      articleId: article.id,
      translationId: translation.props.id,
      slug: props.slug ?? "preview",
      language,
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
      storyFileIds: [...props.storyFileIds],
      authors: props.authorIds.map((id) => ({ name: names.get(id) ?? "" })).filter((author) => author.name),
      publishedAt: publishedAt.toISOString(),
      updatedAt: translation.props.visibleUpdatedAt?.toISOString() ?? null,
      readingMinutes: translation.props.readingMinutes,
      corrections: (await this.corrections.listForTranslation(translation.props.id)).map((correction) => ({
        description: correction.description,
        correctedAt: correction.correctedAt.toISOString(),
      })),
      otherLanguage: other?.isPublished && props.slug ? { language: other.props.language, slug: props.slug } : null,
      isSponsored: props.isSponsored,
      sponsorName: props.sponsorName,
    };
  }
}
