import type { Actor } from "@/server/platform/permissions/actor";
import type { ArticleListItem, ListArticlesQuery } from "@/shared/contracts/articles.contract";
import type { ArticleRepository } from "../domain/article-repository";
import { requireListPermission, seesAll } from "./article-access";
import { toListItem } from "./article-editor-view";
import type { ArticleViews } from "./ports/article-ports";

export type ListArticlesResult = {
  items: ArticleListItem[];
  meta: { page: number; pageSize: number; total: number; waitingForReview: number };
};

/** The articles list (A-ART-10): filters, headline search, newest change first; writers see their own. */
export class ListArticles {
  constructor(
    private readonly articles: ArticleRepository,
    private readonly views: ArticleViews,
  ) {}

  async execute(actor: Actor, query: ListArticlesQuery): Promise<ListArticlesResult> {
    requireListPermission(actor);
    const { items, total, waitingForReview } = await this.articles.listForDashboard({
      ...query,
      from: query.from ? new Date(`${query.from}T00:00:00+03:00`) : undefined,
      to: query.to ? new Date(`${query.to}T23:59:59.999+03:00`) : undefined,
      onlyAuthorId: seesAll(actor) ? undefined : actor.id,
    });
    const views = await this.views.lastSevenDays(items.map((item) => item.id));
    return {
      items: items.map((item) => toListItem(item, views)),
      meta: { page: query.page, pageSize: query.pageSize, total, waitingForReview },
    };
  }
}
