import type { ArticleEditorView, ArticleLanguage, ArticleListItem } from "@/shared/contracts/articles.contract";
import type { ArticleType } from "@/shared/vocabulary/article-types";

export type { ArticleLanguage, ArticleListItem, ArticleEditorView };

export type ArticleStatusFilter = "draft" | "ready_for_review" | "scheduled" | "published" | "unpublished" | "archived";

export interface ArticleListFilters {
  q?: string;
  status?: ArticleStatusFilter;
  language?: ArticleLanguage;
  type?: ArticleType;
  storyFileId?: string;
  missingTranslation?: boolean;
  page?: number;
  pageSize?: number;
}

export interface ArticleListMeta {
  page: number;
  pageSize: number;
  total: number;
  waitingForReview: number;
}

export interface ArticleListResult {
  items: ArticleListItem[];
  meta: ArticleListMeta;
}

export interface CreateArticleInput {
  language: ArticleLanguage;
  type?: ArticleType;
  sectionId?: string;
}
