import "server-only";
import { NoPublishedArticlesYet, type PublishedArticles } from "./published-articles";

/** Replaced by `useCases.listPublishedArticles()` from the articles module when spec 03 is merged. */
export const NoPublishedArticles: PublishedArticles = new NoPublishedArticlesYet();
