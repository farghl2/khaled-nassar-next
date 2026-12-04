import type { PublishedArticleCard } from "@/shared/contracts/public-articles.contract";
import { ArticleCard } from "./article-card";

/** A list of article cards (spec 03 §8), for related articles and spec 04's pages. */
export function ArticleCardList({ cards, labels }: { cards: readonly PublishedArticleCard[]; labels: Parameters<typeof ArticleCard>[0]["labels"] }) {
  return (
    <ul className="flex flex-col">
      {cards.map((card) => (
        <li key={card.articleId}>
          <ArticleCard card={card} labels={labels} />
        </li>
      ))}
    </ul>
  );
}
