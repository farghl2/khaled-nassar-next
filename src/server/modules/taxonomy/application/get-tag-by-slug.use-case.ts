import type { TagRepository } from "../domain/tag-repository";
import { toTagView, type TagView } from "./taxonomy-views";

/** For the tag page: null when the tag is unknown, merged or deleted, so the page can look for a redirect. */
export class GetTagBySlug {
  constructor(private readonly tags: TagRepository) {}

  async execute(input: { slug: string }): Promise<TagView | null> {
    const tag = await this.tags.findBySlug(input.slug);
    return tag?.isLive ? toTagView(tag) : null;
  }
}
