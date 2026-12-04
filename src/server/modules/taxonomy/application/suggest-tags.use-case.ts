import { requireAnyPermission, type Actor } from "@/server/platform/permissions/actor";
import { normalizeArabic } from "@/server/platform/text/normalize-arabic";
import type { TagKind } from "../domain/tag";
import type { TagRepository } from "../domain/tag-repository";
import { READ_TAXONOMY } from "./permissions";
import type { ArticleTaxonomyUsage } from "./ports/article-taxonomy-usage.port";

export type TagSuggestion = { id: string; slug: string; kind: TagKind; nameAr: string; nameEn: string; articleCount: number };

export const SUGGESTION_LIMIT_MAX = 10;

/**
 * Existing tags while typing, so duplicates aren't created (A-TAX-02, spec 04 §2.7): names whose words
 * start with the text first, then similar names; within each group the most used first.
 */
export class SuggestTags {
  constructor(
    private readonly tags: TagRepository,
    private readonly usage: ArticleTaxonomyUsage,
  ) {}

  async execute(actor: Actor, input: { q: string; limit: number; excludeIds?: readonly string[] }): Promise<TagSuggestion[]> {
    requireAnyPermission(actor, READ_TAXONOMY);
    const q = normalizeArabic(input.q);
    if (!q) return [];
    const limit = Math.min(Math.max(input.limit, 1), SUGGESTION_LIMIT_MAX);
    const matches = await this.tags.suggest(q, limit * 3, input.excludeIds ?? []);
    const counts = await this.usage.tagUsage(matches.map((match) => match.tag.props.id));
    const used = (id: string) => counts.get(id)?.total ?? 0;
    return matches
      .sort((a, b) => Number(b.startsWord) - Number(a.startsWord) || used(b.tag.props.id) - used(a.tag.props.id) || b.similarity - a.similarity)
      .slice(0, limit)
      .map(({ tag }) => {
        const { id, slug, kind, nameAr, nameEn } = tag.props;
        return { id, slug, kind, nameAr, nameEn, articleCount: used(id) };
      });
  }
}
