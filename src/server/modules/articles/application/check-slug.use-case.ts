import type { Actor } from "@/server/platform/permissions/actor";
import type { SlugCheck } from "@/shared/contracts/articles.contract";
import type { ArticleRepository } from "../domain/article-repository";
import { suggestAlternative, toArticleSlug } from "../domain/article-slug";
import { requireListPermission } from "./article-access";
import type { SlugAvailability } from "./ports/article-ports";

/** Live slug check in the SEO card (A-ART-07): normalised slug, free or the first free suggestion. */
export class CheckSlug {
  constructor(
    private readonly articles: ArticleRepository,
    private readonly availability: SlugAvailability,
  ) {}

  async execute(actor: Actor, input: { slug: string; articleId?: string }): Promise<SlugCheck> {
    requireListPermission(actor);
    const slug = toArticleSlug(input.slug);
    const taken = (candidate: string) => this.availability.isTaken(candidate, input.articleId);
    if (!(await taken(slug))) return { slug, available: true };
    return { slug, available: false, suggestion: await suggestAlternative(slug, taken) };
  }
}
