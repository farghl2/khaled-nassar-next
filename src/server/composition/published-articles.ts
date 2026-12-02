import "server-only";

/**
 * The article lists on section, tag and opinion pages come from spec 03's ListPublishedArticles
 * (articles module index.ts; spec 04 §2.12). Until the articles branch is merged, this stand-in has the
 * agreed shape and returns no articles. At the merge, `publishedArticles` in public-collections.ts
 * switches to the real use case and these types to spec 03's.
 */
export type PublishedArticleCard = {
  id: string;
  slug: string;
  title: string;
  type: string;
  publishedAt: Date;
};

export type ListPublishedArticlesInput = {
  sectionId?: string;
  tagId?: string;
  types?: readonly string[];
  language: "ar" | "en";
  page: number;
  pageSize: number;
};

export type PublishedArticlesPage = { items: PublishedArticleCard[]; meta: { page: number; pageSize: number; total: number } };

export interface PublishedArticles {
  execute(input: ListPublishedArticlesInput): Promise<PublishedArticlesPage>;
}

export class NoPublishedArticlesYet implements PublishedArticles {
  async execute(input: ListPublishedArticlesInput): Promise<PublishedArticlesPage> {
    return { items: [], meta: { page: input.page, pageSize: input.pageSize, total: 0 } };
  }
}
