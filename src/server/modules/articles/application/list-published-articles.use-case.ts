import { InvalidInputError } from "@/server/platform/errors/application-errors";
import type { PublishedArticleCard } from "@/shared/contracts/public-articles.contract";
import { isArticleType, type ArticleType } from "@/shared/vocabulary/article-types";
import type { ArticleRepository } from "../domain/article-repository";
import type { Language } from "../domain/working-copy";
import type { MediaSummaries } from "./ports/article-ports";
import { toPublicImage } from "./public-images";

export type ListPublishedArticlesInput = {
  language: Language;
  sectionId?: string;
  tagId?: string;
  /** Articles linked to a story file (spec 05). */
  storyFileId?: string;
  types?: readonly ArticleType[];
  /** Only these articles (at most 50), e.g. the home page's lead story with its image. */
  ids?: readonly string[];
  page?: number;
  pageSize?: number;
};

export type ListPublishedArticlesOutput = {
  items: PublishedArticleCard[];
  meta: { page: number; pageSize: number; total: number };
};

const MAX_IDS = 50;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function invalid(field: string): InvalidInputError {
  return new InvalidInputError("VALIDATION_FAILED", "Some fields are not valid", { [field]: ["invalid"] });
}

/**
 * Published articles in one language, newest first (spec 03 §4, the contract agreed in spec 04 §2.12).
 * For section, tag and opinion pages and later the home page. The caller caches it with its own tags.
 */
export class ListPublishedArticles {
  constructor(
    private readonly articles: ArticleRepository,
    private readonly media: MediaSummaries,
  ) {}

  async execute(input: ListPublishedArticlesInput): Promise<ListPublishedArticlesOutput> {
    const page = input.page ?? 1;
    const pageSize = input.pageSize ?? 20;
    if (input.language !== "ar" && input.language !== "en") throw invalid("language");
    if (!Number.isInteger(page) || page < 1) throw invalid("page");
    if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 200) throw invalid("pageSize");
    if (input.sectionId !== undefined && !UUID.test(input.sectionId)) throw invalid("sectionId");
    if (input.tagId !== undefined && !UUID.test(input.tagId)) throw invalid("tagId");
    if (input.storyFileId !== undefined && !UUID.test(input.storyFileId)) throw invalid("storyFileId");
    if (input.types?.some((type) => !isArticleType(type))) throw invalid("types");
    if (input.ids && input.ids.length > MAX_IDS) throw invalid("ids");

    const { items, total } = await this.articles.listPublished({
      language: input.language,
      sectionId: input.sectionId,
      tagId: input.tagId,
      storyFileId: input.storyFileId,
      types: input.types?.length ? input.types : undefined,
      ids: input.ids,
      page,
      pageSize,
    });
    const images = await this.media.summaries(items.map((row) => row.article.props.featuredImageId).filter((id): id is string => Boolean(id)));

    return {
      items: items.map(({ article, translation, snapshot }) => {
        const image = article.props.featuredImageId ? images.get(article.props.featuredImageId) : undefined;
        const full = image ? toPublicImage(image, input.language) : null;
        return {
          articleId: article.id,
          slug: article.props.slug as string,
          language: input.language,
          type: article.props.type as ArticleType,
          title: snapshot.title,
          subheadline: snapshot.subheadline,
          firstPoint: snapshot.whatHappened[0] ?? null,
          featuredImage: full ? { mediaId: full.mediaId, url: full.url, width: full.width, height: full.height, alt: full.alt, dominantColor: full.dominantColor } : null,
          sectionId: article.props.sectionId as string,
          tagIds: [...article.props.tagIds],
          publishedAt: (translation.props.firstPublishedAt as Date).toISOString(),
          updatedAt: translation.props.visibleUpdatedAt?.toISOString() ?? null,
          readingMinutes: translation.props.readingMinutes,
          isSponsored: article.props.isSponsored,
          sponsorName: article.props.sponsorName,
        };
      }),
      meta: { page, pageSize, total },
    };
  }
}
