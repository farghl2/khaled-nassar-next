import { requireAnyPermission, type Actor } from "@/server/platform/permissions/actor";
import { normalizeArabic } from "@/server/platform/text/normalize-arabic";
import type { TagKind } from "../domain/tag";
import type { TagRepository } from "../domain/tag-repository";
import { toTagAdmin, type TagAdmin } from "./admin-views";
import { READ_TAXONOMY } from "./permissions";
import type { ArticleTaxonomyUsage } from "./ports/article-taxonomy-usage.port";

export const TAG_PAGE_SIZE_MAX = 50;

export type ListTagsInput = { q?: string; kind?: TagKind; sort: "name" | "mostUsed" | "newest"; page: number; pageSize: number };

/** The dashboard's tag list (spec 04 §4). "Most used" sorts in memory: usage lives in the articles module. */
export class ListTags {
  constructor(
    private readonly tags: TagRepository,
    private readonly usage: ArticleTaxonomyUsage,
  ) {}

  async execute(actor: Actor, input: ListTagsInput): Promise<{ items: TagAdmin[]; meta: { page: number; pageSize: number; total: number } }> {
    requireAnyPermission(actor, READ_TAXONOMY);
    const pageSize = Math.min(Math.max(input.pageSize, 1), TAG_PAGE_SIZE_MAX);
    const page = Math.max(input.page, 1);
    const q = input.q ? normalizeArabic(input.q) : "";
    const filter = { ...(q ? { q } : {}), ...(input.kind ? { kind: input.kind } : {}) };

    if (input.sort === "mostUsed") {
      const all = await this.tags.findAllLive(filter);
      const counts = await this.usage.tagUsage(all.map((tag) => tag.props.id));
      const total = (id: string) => counts.get(id)?.total ?? 0;
      all.sort((a, b) => total(b.props.id) - total(a.props.id) || a.props.nameEn.localeCompare(b.props.nameEn));
      const items = all.slice((page - 1) * pageSize, page * pageSize);
      return { items: items.map((tag) => toTagAdmin(tag, counts.get(tag.props.id))), meta: { page, pageSize, total: all.length } };
    }

    const result = await this.tags.listLive({ ...filter, sort: input.sort, page, pageSize });
    const counts = await this.usage.tagUsage(result.items.map((tag) => tag.props.id));
    return { items: result.items.map((tag) => toTagAdmin(tag, counts.get(tag.props.id))), meta: { page, pageSize, total: result.total } };
  }
}
