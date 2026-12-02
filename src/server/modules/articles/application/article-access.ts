import { can, requireAnyPermission, requirePermission, type Actor } from "@/server/platform/permissions/actor";
import type { Article } from "../domain/article";
import { ArticleNotFoundError, NotYourArticleError } from "../domain/article-errors";

/**
 * Who may see and change which article (spec 03 §5). `viewContent`, `editOthers` or `publish` see every
 * article; with only `draft`/`editOwn` a person sees their own, and others' articles answer 404.
 */
export function seesAll(actor: Actor): boolean {
  return can(actor, "viewContent") || can(actor, "editOthers") || can(actor, "publish");
}

export function requireListPermission(actor: Actor): void {
  requireAnyPermission(actor, ["viewContent", "draft", "editOwn", "editOthers", "publish"]);
}

export function assertCanSee(actor: Actor, article: Article | null): Article {
  requireListPermission(actor);
  if (!article || (!seesAll(actor) && !article.isAuthor(actor.id))) throw new ArticleNotFoundError();
  return article;
}

export function canEdit(actor: Actor, article: Article): boolean {
  return can(actor, "editOthers") || (can(actor, "editOwn") && article.isAuthor(actor.id));
}

/** Edit permission: `editOthers`, or `editOwn` on one's own article. */
export function assertCanEdit(actor: Actor, article: Article | null): Article {
  const seen = assertCanSee(actor, article);
  if (!canEdit(actor, seen)) throw new NotYourArticleError();
  return seen;
}

/** Changing what readers see (a live article's shared fields, a published slug) also needs `publish` (spec 03 §2.4). */
export function assertCanChangeLive(actor: Actor, readersSeeIt: boolean): void {
  if (readersSeeIt) requirePermission(actor, "publish");
}
