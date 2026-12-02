import { requireAnyPermission, type Actor } from "@/server/platform/permissions/actor";
import type { TagRepository } from "../domain/tag-repository";
import { TagNotFoundError } from "../domain/taxonomy-errors";
import { toTagAdmin, type TagAdmin } from "./admin-views";
import { READ_TAXONOMY } from "./permissions";
import type { ArticleTaxonomyUsage } from "./ports/article-taxonomy-usage.port";

export class GetTag {
  constructor(
    private readonly tags: TagRepository,
    private readonly usage: ArticleTaxonomyUsage,
  ) {}

  async execute(actor: Actor, id: string): Promise<TagAdmin> {
    requireAnyPermission(actor, READ_TAXONOMY);
    const tag = await this.tags.findById(id);
    if (!tag?.isLive) throw new TagNotFoundError();
    return toTagAdmin(tag, (await this.usage.tagUsage([id])).get(id));
  }
}
