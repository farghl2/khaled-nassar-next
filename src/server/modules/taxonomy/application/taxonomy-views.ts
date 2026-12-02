import type { Section } from "../domain/section";
import type { Tag, TagKind } from "../domain/tag";

/** What other modules and public pages get for a section or tag (spec 04 §4). */
export type SectionView = { id: string; slug: string; nameAr: string; nameEn: string };
export type SectionDetailView = SectionView & { descriptionAr: string | null; descriptionEn: string | null };
export type TagView = { id: string; slug: string; kind: TagKind; nameAr: string; nameEn: string; wikidataId: string | null };
export type PublicSection = SectionView & { hasArticles: boolean };

export function toSectionView(section: Section): SectionView {
  const { id, slug, nameAr, nameEn } = section.props;
  return { id, slug, nameAr, nameEn };
}

export function toSectionDetailView(section: Section): SectionDetailView {
  return { ...toSectionView(section), descriptionAr: section.props.descriptionAr, descriptionEn: section.props.descriptionEn };
}

export function toTagView(tag: Tag): TagView {
  const { id, slug, kind, nameAr, nameEn, wikidataId } = tag.props;
  return { id, slug, kind, nameAr, nameEn, wikidataId };
}
