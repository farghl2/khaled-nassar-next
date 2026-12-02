import type { Tag } from "../domain/tag";
import type { TagRepository } from "../domain/tag-repository";
import { TagNameTakenError } from "../domain/taxonomy-errors";

/** Two live tags can't share a name in either language; the error carries the existing tag (spec 04 §2.7). */
export async function assertTagNamesFree(tags: TagRepository, tag: Tag): Promise<void> {
  const { id, nameArKey, nameEnKey } = tag.props;
  for (const [language, field, key] of [["ar", "nameAr", nameArKey], ["en", "nameEn", nameEnKey]] as const) {
    const existingId = await tags.findLiveIdByNameKey(language, key, id);
    if (!existingId) continue;
    const existing = await tags.findById(existingId);
    const p = existing?.props;
    throw new TagNameTakenError(field, { id: existingId, slug: p?.slug ?? "", kind: p?.kind ?? "topic", nameAr: p?.nameAr ?? "", nameEn: p?.nameEn ?? "" });
  }
}
