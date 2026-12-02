import type { Tag } from "../domain/tag";
import type { TagRepository } from "../domain/tag-repository";
import { TagsNotFoundError } from "../domain/taxonomy-errors";
import { toTagView, type TagView } from "./taxonomy-views";

/** Merges are re-pointed to the final kept tag, so one hop is enough; a few more guard against bad data. */
const MAX_MERGE_HOPS = 5;

/**
 * For spec 03: turns an article's tag ids into tags. Keeps the input order and removes repeats; a merged
 * tag becomes the tag it was merged into (an editor open during a merge keeps working); unknown and
 * deleted ids are all reported in one TagsNotFound.
 */
export class ResolveTags {
  constructor(private readonly tags: TagRepository) {}

  async execute(input: { tagIds: readonly string[] }): Promise<TagView[]> {
    const requested = [...new Set(input.tagIds)];
    if (requested.length === 0) return [];

    const known = new Map((await this.tags.findByIds(requested)).map((tag) => [tag.props.id, tag]));
    const resolved: Tag[] = [];
    const missing: string[] = [];
    for (const id of requested) {
      const tag = await this.followMerges(known.get(id) ?? null, known);
      if (tag) resolved.push(tag);
      else missing.push(id);
    }
    if (missing.length > 0) throw new TagsNotFoundError(missing);

    const seen = new Set<string>();
    return resolved.filter((tag) => !seen.has(tag.props.id) && seen.add(tag.props.id)).map(toTagView);
  }

  private async followMerges(start: Tag | null, known: Map<string, Tag>): Promise<Tag | null> {
    let tag = start;
    for (let hop = 0; tag && hop <= MAX_MERGE_HOPS; hop += 1) {
      if (tag.isLive) return tag;
      const nextId = tag.props.mergedIntoId;
      if (!nextId) return null;
      tag = known.get(nextId) ?? (await this.tags.findById(nextId));
      if (tag) known.set(nextId, tag);
    }
    return null;
  }
}
